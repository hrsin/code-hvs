/**
 * Interaction (Brief §7.4): raycast only against registered meshes, at most once per frame and
 * only after the pointer moved. The canvas sits behind the page (`pointer-events: none`), so
 * pointer events are read on `window` and ignored over DOM controls or `[data-scene-block]`.
 * Enter activates the hovered object (a pointer-plus-keyboard user), unless focus is in a DOM
 * control; full keyboard and screen-reader access is the DOM mirror's job (SceneA11yMirror).
 */
import { Raycaster, Vector2, Vector3, type Camera, type Intersection, type Object3D } from 'three';
import type { InteractiveInfo, ObjectHoverEvent } from './types';

export interface InteractiveOptions extends InteractiveInfo {
  onHover?: (hovered: boolean) => void;
  onClick?: () => void;
}

export interface Interaction {
  register(object: Object3D, opts: InteractiveOptions): () => void;
  /** Call once per frame (raycasts only if the pointer moved). */
  update(): void;
  /**
   * Light objects by id from outside the scene (a DOM card or chip, ADR-021): the same hover
   * effects and rim glow as the pointer, without the tooltip or cursor. Empty clears.
   */
  highlight(ids: readonly string[]): void;
  hovered(): InteractiveInfo | null;
  dispose(): void;
}

export interface InteractionOptions {
  camera: Camera;
  canvas: HTMLElement;
  onHover: (e: ObjectHoverEvent) => void;
  onClick: (info: InteractiveInfo) => void;
  setCursor?: (state: 'target' | null) => void;
  /** The lit objects changed: pointer hover first, then highlighted ones (drives the rim glow). */
  onTarget?: (objects: readonly Object3D[]) => void;
  /** DOM targets that own the pointer (the 3D object behind them is not hovered or clicked). */
  isBlocked?: (target: EventTarget | null) => boolean;
  win?: Window;
}

const BLOCKING =
  'a, button, input, textarea, select, label, summary, [role="button"], [role="link"], [tabindex]:not([tabindex="-1"]), [contenteditable], [data-scene-block]';

export function isBlockedByDom(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(BLOCKING) !== null;
}

export function createInteraction(opts: InteractionOptions): Interaction {
  const win = opts.win ?? window;
  const isBlocked = opts.isBlocked ?? isBlockedByDom;
  const registry = new Map<Object3D, InteractiveOptions>();
  const raycaster = new Raycaster();
  const ndc = new Vector2();
  const point = new Vector3();
  let targets: Object3D[] = [];
  let pointer: { x: number; y: number } | null = null;
  let moved = false;
  let current: { object: Object3D; info: InteractiveOptions } | null = null;
  /** Objects lit by `highlight()`, and every object whose `onHover(true)` is in effect. */
  let forced = new Set<Object3D>();
  let lit: Object3D[] = [];

  /** One hover state per object, whichever source (pointer or highlight) asks for it. */
  const sync = () => {
    const next = [...new Set([...(current ? [current.object] : []), ...forced])];
    const same = next.length === lit.length && next.every((o, i) => o === lit[i]);
    if (same) return;
    for (const o of lit) if (!next.includes(o)) registry.get(o)?.onHover?.(false);
    for (const o of next) if (!lit.includes(o)) registry.get(o)?.onHover?.(true);
    lit = next;
    opts.onTarget?.(lit);
  };

  /** Registered ancestor of a hit (props are groups; the hit is usually a child mesh). */
  const owner = (hit: Intersection): Object3D | null => {
    for (let o: Object3D | null = hit.object; o; o = o.parent) if (registry.has(o)) return o;
    return null;
  };

  const pick = (x: number, y: number): { object: Object3D; hit: Intersection } | null => {
    const r = opts.canvas.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0 || targets.length === 0) return null;
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    if (Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1) return null;
    raycaster.setFromCamera(ndc, opts.camera);
    for (const hit of raycaster.intersectObjects(targets, true)) {
      const object = owner(hit);
      if (object && object.visible) return { object, hit };
    }
    return null;
  };

  const toScreen = (world: Vector3) => {
    const r = opts.canvas.getBoundingClientRect();
    point.copy(world).project(opts.camera);
    return { x: r.left + ((point.x + 1) / 2) * r.width, y: r.top + ((1 - point.y) / 2) * r.height };
  };

  const setHover = (next: { object: Object3D; hit: Intersection } | null) => {
    const prev = current;
    if (next?.object !== prev?.object) {
      current = next ? { object: next.object, info: registry.get(next.object)! } : null;
      opts.setCursor?.(current ? 'target' : null);
      sync();
    }
    if (current && next) {
      const { x, y } = toScreen(next.hit.point);
      const { id, label, route } = current.info;
      opts.onHover({ object: { id, label, route }, x, y });
    } else if (prev && !current) {
      opts.onHover({ object: null, x: pointer?.x ?? 0, y: pointer?.y ?? 0 });
    }
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return; // touch has no hover; taps arrive as clicks
    pointer = isBlocked(e.target) ? null : { x: e.clientX, y: e.clientY };
    moved = true;
  };
  const onLeave = (e: PointerEvent) => {
    if (e.relatedTarget) return;
    pointer = null;
    moved = true;
  };
  const activate = (info: InteractiveOptions) => {
    info.onClick?.();
    opts.onClick({ id: info.id, label: info.label, route: info.route });
  };
  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || isBlocked(e.target)) return;
    const found = pick(e.clientX, e.clientY);
    if (found) activate(registry.get(found.object)!);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.defaultPrevented || e.repeat || !current) return;
    // Focus on a link, button or field owns Enter; only the page body hands it to the scene.
    if (isBlocked(e.target)) return;
    e.preventDefault();
    activate(current.info);
  };
  win.addEventListener('pointermove', onMove, { passive: true });
  win.addEventListener('pointerout', onLeave, { passive: true });
  win.addEventListener('click', onClick);
  win.addEventListener('keydown', onKey);

  return {
    register(object, info) {
      registry.set(object, info);
      targets = [...registry.keys()];
      return () => {
        if (current?.object === object) setHover(null);
        if (forced.delete(object)) sync();
        registry.delete(object);
        targets = [...registry.keys()];
      };
    },
    update() {
      if (!moved) return;
      moved = false;
      setHover(pointer ? pick(pointer.x, pointer.y) : null);
    },
    highlight(ids) {
      const wanted = new Set(ids);
      forced = new Set([...registry].filter(([, info]) => wanted.has(info.id)).map(([o]) => o));
      sync();
    },
    hovered: () =>
      current
        ? { id: current.info.id, label: current.info.label, route: current.info.route }
        : null,
    dispose() {
      win.removeEventListener('pointermove', onMove);
      win.removeEventListener('pointerout', onLeave);
      win.removeEventListener('click', onClick);
      win.removeEventListener('keydown', onKey);
      if (current) opts.setCursor?.(null);
      if (lit.length) opts.onTarget?.([]);
      current = null;
      forced.clear();
      lit = [];
      registry.clear();
      targets = [];
    },
  };
}
