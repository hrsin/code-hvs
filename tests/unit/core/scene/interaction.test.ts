import { createInteraction, isBlockedByDom } from '@core/scene/interaction';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';

const live: Array<{ dispose(): void }> = [];

function setup() {
  const camera = new PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0, 0);
  camera.lookAt(0, 0, -1);
  camera.updateMatrixWorld();
  const canvas = document.createElement('canvas');
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 }) as DOMRect;
  document.body.append(canvas);
  // A prop = a group whose child mesh is what the ray hits.
  const prop = new Group();
  const mesh = new Mesh(new BoxGeometry(2, 2, 2), new MeshBasicMaterial());
  prop.add(mesh);
  prop.position.set(0, 0, -5);
  prop.updateMatrixWorld();
  const onHover = vi.fn();
  const onClick = vi.fn();
  const setCursor = vi.fn();
  const propHover = vi.fn();
  const onTarget = vi.fn();
  const ix = createInteraction({ camera, canvas, onHover, onClick, setCursor, onTarget });
  live.push(ix);
  ix.register(prop, { id: 'box', label: 'Box', route: '/projects', onHover: propHover });
  return { ix, onHover, onClick, setCursor, propHover, onTarget, prop };
}

const move = (x: number, y: number, target: EventTarget = document.body) =>
  target.dispatchEvent(
    new PointerEvent('pointermove', {
      clientX: x,
      clientY: y,
      pointerType: 'mouse',
      bubbles: true,
    }),
  );

afterEach(() => {
  // Undisposed instances keep window listeners and would answer later tests' events.
  live.splice(0).forEach((ix) => ix.dispose());
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('interaction', () => {
  it('hovers a registered prop with a screen position, sets the cursor, then leaves', () => {
    const { ix, onHover, setCursor, propHover } = setup();
    move(50, 50);
    ix.update();
    expect(onHover).toHaveBeenLastCalledWith({
      object: { id: 'box', label: 'Box', route: '/projects' },
      x: expect.closeTo(50, 0),
      y: expect.closeTo(50, 0),
    });
    expect(setCursor).toHaveBeenLastCalledWith('target');
    expect(propHover).toHaveBeenLastCalledWith(true);
    move(2, 2); // empty space
    ix.update();
    expect(onHover).toHaveBeenLastCalledWith(expect.objectContaining({ object: null }));
    expect(setCursor).toHaveBeenLastCalledWith(null);
    expect(propHover).toHaveBeenLastCalledWith(false);
  });

  it('raycasts at most once per frame and only after the pointer moved', () => {
    const spy = vi.spyOn(Raycaster.prototype, 'intersectObjects');
    const { ix } = setup();
    ix.update(); // no movement yet
    expect(spy).not.toHaveBeenCalled();
    for (let i = 0; i < 10; i++) move(40 + i, 50);
    ix.update();
    ix.update();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('click emits objectClick; DOM controls on top block it', () => {
    const { onClick } = setup();
    document.body.dispatchEvent(
      new MouseEvent('click', { clientX: 50, clientY: 50, bubbles: true }),
    );
    expect(onClick).toHaveBeenCalledWith({ id: 'box', label: 'Box', route: '/projects' });
    const button = document.createElement('button');
    document.body.append(button);
    button.dispatchEvent(new MouseEvent('click', { clientX: 50, clientY: 50, bubbles: true }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('Enter activates the hovered object, but not from a focused control or with nothing hovered', () => {
    const { ix, onClick } = setup();
    const enter = (target: EventTarget = document.body) =>
      target.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
      );
    enter();
    expect(onClick).not.toHaveBeenCalled(); // nothing hovered yet
    move(50, 50);
    ix.update();
    const button = document.createElement('button');
    document.body.append(button);
    enter(button);
    expect(onClick).not.toHaveBeenCalled();
    enter();
    expect(onClick).toHaveBeenCalledWith({ id: 'box', label: 'Box', route: '/projects' });
  });

  it('reports the hovered object for the rim glow, and clears it on leave', () => {
    const { ix, onTarget, prop } = setup();
    move(50, 50);
    ix.update();
    expect(onTarget).toHaveBeenLastCalledWith([prop]);
    move(2, 2);
    ix.update();
    expect(onTarget).toHaveBeenLastCalledWith([]);
  });

  it('highlight() lights an object by id without tooltip or cursor, and shares hover state', () => {
    const { ix, onTarget, prop, propHover, onHover, setCursor } = setup();
    ix.highlight(['box', 'unknown']);
    expect(propHover).toHaveBeenLastCalledWith(true);
    expect(onTarget).toHaveBeenLastCalledWith([prop]);
    expect(onHover).not.toHaveBeenCalled();
    expect(setCursor).not.toHaveBeenCalled();
    // The pointer enters and leaves the same object: its hover stays on (one state per object).
    move(50, 50);
    ix.update();
    move(2, 2);
    ix.update();
    expect(propHover).toHaveBeenCalledTimes(1);
    ix.highlight([]);
    expect(propHover).toHaveBeenLastCalledWith(false);
    expect(onTarget).toHaveBeenLastCalledWith([]);
    // Pointer hover is kept when a highlight ends.
    move(50, 50);
    ix.update();
    ix.highlight(['box']);
    ix.highlight([]);
    expect(propHover).toHaveBeenLastCalledWith(true);
  });

  it('hover is suppressed over blocking DOM', () => {
    const { ix, onHover } = setup();
    const link = document.createElement('a');
    link.href = '#';
    document.body.append(link);
    move(50, 50, link);
    ix.update();
    expect(onHover).not.toHaveBeenCalled();
  });

  it('unregistered and invisible objects are not hit', () => {
    const { ix, onHover, prop } = setup();
    prop.visible = false;
    move(50, 50);
    ix.update();
    expect(onHover).not.toHaveBeenCalled();
  });

  it('dispose removes listeners and resets the cursor', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const { ix, setCursor } = setup();
    move(50, 50);
    ix.update();
    ix.dispose();
    expect(setCursor).toHaveBeenLastCalledWith(null);
    expect(remove.mock.calls.length).toBe(add.mock.calls.length);
  });

  it('isBlockedByDom recognises controls and opt-out regions', () => {
    const block = document.createElement('div');
    block.dataset.sceneBlock = '';
    const inner = document.createElement('span');
    block.append(inner);
    expect(isBlockedByDom(inner)).toBe(true);
    expect(isBlockedByDom(document.createElement('p'))).toBe(false);
    expect(isBlockedByDom(null)).toBe(false);
  });
});
