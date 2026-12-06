import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { colorAlpha, coversBox, createCoverWatch } from '@core/scene/coverWatch';

const VIEW = { w: 390, h: 844 };
/** The canvas box: the viewport minus a reserved 10px scrollbar gutter. */
const CANVAS = {
  left: 0,
  top: 0,
  right: VIEW.w - 10,
  bottom: VIEW.h,
  width: VIEW.w - 10,
  height: VIEW.h,
};
function canvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.getBoundingClientRect = () => ({ ...CANVAS }) as DOMRect;
  document.body.append(c);
  return c;
}

/** Give `el` a layout box and computed style (jsdom has no layout). */
function paint(
  el: HTMLElement,
  {
    rect = { left: 0, top: 0, right: CANVAS.right, bottom: VIEW.h },
    bg = 'rgb(7, 8, 11)',
    opacity = '1',
    visibility = 'visible',
    display = 'block',
  } = {},
) {
  el.getBoundingClientRect = () => ({ ...rect }) as DOMRect;
  styles.set(el, { backgroundColor: bg, opacity, visibility, display });
}

const styles = new Map<Element, Partial<CSSStyleDeclaration>>();
let frames: FrameRequestCallback[] = [];
const tick = () => new Promise((r) => setTimeout(r, 0));
const flush = () => {
  const run = frames;
  frames = [];
  run.forEach((cb) => cb(0));
};

beforeEach(() => {
  vi.spyOn(window, 'getComputedStyle').mockImplementation(
    (el) => (styles.get(el) ?? { display: 'none' }) as CSSStyleDeclaration,
  );
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => frames.push(cb));
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  styles.clear();
  frames = [];
  document.body.innerHTML = '';
});

describe('colorAlpha', () => {
  it('reads rgb/rgba, the slash syntax and keywords', () => {
    expect(colorAlpha('rgb(7, 8, 11)')).toBe(1);
    expect(colorAlpha('rgba(7, 8, 11, 0.94)')).toBe(0.94);
    expect(colorAlpha('oklab(0.1 0 0 / 0.94)')).toBe(0.94);
    expect(colorAlpha('color(srgb 0 0 0 / 50%)')).toBe(0.5);
    expect(colorAlpha('transparent')).toBe(0);
  });
});

describe('coversBox', () => {
  it('needs the whole canvas box, visible, and fully opaque', () => {
    const el = document.createElement('div');
    paint(el);
    expect(coversBox(el, CANVAS)).toBe(true);
    paint(el, { rect: { left: 0, top: 0, right: VIEW.w, bottom: 500 } }); // desktop-size panel
    expect(coversBox(el, CANVAS)).toBe(false);
    paint(el, { opacity: '0.6' }); // mid-fade
    expect(coversBox(el, CANVAS)).toBe(false);
    paint(el, { bg: 'rgba(7, 8, 11, 0.94)' }); // translucent sheet
    expect(coversBox(el, CANVAS)).toBe(false);
    paint(el, { visibility: 'hidden' }); // closed menu
    expect(coversBox(el, CANVAS)).toBe(false);
    paint(el, { display: 'none' }); // [hidden] panel
    expect(coversBox(el, CANVAS)).toBe(false);
    // Stopping at the scrollbar gutter is fine: the canvas stops there too.
    paint(el, { rect: { left: 0, top: 0, right: CANVAS.right, bottom: VIEW.h } });
    expect(coversBox(el, CANVAS)).toBe(true);
    paint(el, { rect: { left: 0, top: 0, right: CANVAS.right - 1, bottom: VIEW.h } });
    expect(coversBox(el, CANVAS)).toBe(false);
  });
});

describe('createCoverWatch', () => {
  it('reports a cover once it opens and fades in, and its end when it closes', async () => {
    document.body.innerHTML = '<header><div data-scene-cover inert></div></header>';
    const panel = document.querySelector<HTMLElement>('[data-scene-cover]')!;
    paint(panel, { visibility: 'hidden', opacity: '0' });
    const onChange = vi.fn();
    const watch = createCoverWatch(canvas(), onChange);
    flush();
    expect(onChange).not.toHaveBeenCalled();

    paint(panel, { opacity: '0.2' }); // opening: visible but fading in
    // As menu.ts does (jsdom doesn't reflect the inert property, so set the attributes).
    document.querySelector('header')!.dataset.menuOpen = 'true';
    panel.removeAttribute('inert');
    await tick(); // MutationObserver delivery
    flush();
    expect(onChange).not.toHaveBeenCalled();

    paint(panel); // fade finished
    panel.dispatchEvent(new Event('transitionend', { bubbles: true }));
    flush();
    expect(onChange).toHaveBeenLastCalledWith(true);

    paint(panel, { opacity: '0.9' }); // closing
    document.querySelector('header')!.dataset.menuOpen = 'false';
    panel.setAttribute('inert', '');
    await tick();
    flush();
    expect(onChange).toHaveBeenLastCalledWith(false);
    expect(onChange).toHaveBeenCalledTimes(2);
    watch.dispose();
  });

  it('un-covers when the covering element is removed (page swap)', async () => {
    document.body.innerHTML = '<section data-scene-cover></section>';
    paint(document.querySelector<HTMLElement>('[data-scene-cover]')!);
    const onChange = vi.fn();
    createCoverWatch(canvas(), onChange).check();
    expect(onChange).toHaveBeenLastCalledWith(true);
    document.querySelector('[data-scene-cover]')!.remove();
    await tick();
    flush();
    expect(onChange).toHaveBeenLastCalledWith(false);
  });

  it('ignores covers without the opt-in attribute, and dispose releases a held pause', () => {
    document.body.innerHTML = '<div id="plain"></div><div data-scene-cover></div>';
    paint(document.getElementById('plain')!);
    const onChange = vi.fn();
    const watch = createCoverWatch(canvas(), onChange);
    flush();
    expect(onChange).not.toHaveBeenCalled();
    paint(document.querySelector<HTMLElement>('[data-scene-cover]')!);
    watch.check();
    expect(onChange).toHaveBeenLastCalledWith(true);
    watch.dispose();
    expect(onChange).toHaveBeenLastCalledWith(false);
  });
});
