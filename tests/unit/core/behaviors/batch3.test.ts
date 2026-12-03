import { afterEach, describe, expect, it, vi } from 'vitest';
import * as glitch from '@core/behaviors/glitch';
import * as hscroll from '@core/behaviors/hscroll';
import * as sceneHighlight from '@core/behaviors/sceneHighlight';
import { el, pointer, setupBehaviorTest } from '../../helpers/behavior';
import { stubIntersectionObserver } from '../../helpers/dom';

let ctx: ReturnType<typeof setupBehaviorTest>;
afterEach(() => ctx?.teardown());

function listen() {
  const seen: { ids: string[]; source: Element }[] = [];
  const cb = (e: Event) =>
    seen.push((e as CustomEvent<sceneHighlight.SceneHighlightDetail>).detail);
  document.addEventListener(sceneHighlight.SCENE_HIGHLIGHT_EVENT, cb);
  return {
    seen,
    stop: () => document.removeEventListener(sceneHighlight.SCENE_HIGHLIGHT_EVENT, cb),
  };
}

describe('sceneHighlight', () => {
  it('hover and keyboard focus ask for the ids; leaving clears; cleanup leaves no listeners', () => {
    ctx = setupBehaviorTest();
    const card = el('<article><a href="/p">P</a></article>');
    const link = card.querySelector('a')!;
    const ev = listen();
    const cleanup = sceneHighlight.attach(card, { ids: 'pcb-tower billboard-x' });
    card.dispatchEvent(pointer('pointerenter', { pointerType: 'mouse' }));
    expect(ev.seen.at(-1)!.ids).toEqual(['pcb-tower', 'billboard-x']);
    expect(card.hasAttribute(sceneHighlight.ACTIVE_ATTR)).toBe(true);
    card.dispatchEvent(pointer('pointerleave', { pointerType: 'mouse' }));
    expect(ev.seen.at(-1)!.ids).toEqual([]);

    link.focus();
    expect(ev.seen.at(-1)!.ids).toEqual(['pcb-tower', 'billboard-x']);
    // The pointer leaving does not clear while focus is still inside.
    card.dispatchEvent(pointer('pointerleave', { pointerType: 'mouse' }));
    expect(ev.seen.at(-1)!.ids).toHaveLength(2);
    link.blur();
    expect(ev.seen.at(-1)!.ids).toEqual([]);

    link.focus();
    cleanup(); // an active highlight is cleared on teardown (page swap)
    expect(ev.seen.at(-1)!.ids).toEqual([]);
    ev.stop();
    expect(ctx.listeners.count()).toBe(0);
  });

  it('a second element takes over; the first one leaving later does not clear it', () => {
    ctx = setupBehaviorTest();
    document.body.innerHTML = '<div id="a"></div><div id="b"></div>';
    const a = document.getElementById('a')!;
    const b = document.getElementById('b')!;
    const ev = listen();
    const ca = sceneHighlight.attach(a, { ids: 'one' });
    const cb = sceneHighlight.attach(b, { ids: 'two' });
    a.dispatchEvent(pointer('pointerenter', { pointerType: 'mouse' }));
    b.dispatchEvent(pointer('pointerenter', { pointerType: 'mouse' }));
    expect(a.hasAttribute(sceneHighlight.ACTIVE_ATTR)).toBe(false);
    a.dispatchEvent(pointer('pointerleave', { pointerType: 'mouse' }));
    expect(ev.seen.at(-1)!.ids).toEqual(['two']);
    ca();
    cb();
    ev.stop();
  });

  it('touch: tap toggles when `toggle` is set; touch hover is ignored', () => {
    ctx = setupBehaviorTest({ finePointer: false });
    const chip = el('<button>CAN</button>');
    const ev = listen();
    const cleanup = sceneHighlight.attach(chip, { ids: 'can-stream', toggle: true });
    chip.dispatchEvent(pointer('pointerenter', { pointerType: 'touch' }));
    expect(ev.seen).toHaveLength(0);
    chip.click();
    expect(ev.seen.at(-1)!.ids).toEqual(['can-stream']);
    chip.click();
    expect(ev.seen.at(-1)!.ids).toEqual([]);
    cleanup();
    ev.stop();
  });

  it('marks `related` elements while on; a pinned button reports aria-pressed; takeover unpins', () => {
    ctx = setupBehaviorTest();
    document.body.innerHTML =
      '<button id="c">CAN</button><button id="d">SQL</button>' +
      '<article data-project="a"></article><article data-project="b"></article>';
    const c = document.getElementById('c')!;
    const d = document.getElementById('d')!;
    const [a, b] = document.querySelectorAll('article');
    const ev = listen();
    const cc = sceneHighlight.attach(c, {
      ids: 'x',
      related: '[data-project="a"],[data-project="b"]',
      toggle: true,
    });
    const cd = sceneHighlight.attach(d, { related: '[data-project="b"]', toggle: true });
    expect(c.getAttribute('aria-pressed')).toBe('false');

    c.click(); // pin (keyboard Enter/Space arrive as clicks too)
    expect(c.getAttribute('aria-pressed')).toBe('true');
    expect([a, b].map((x) => x!.hasAttribute(sceneHighlight.RELATED_ATTR))).toEqual([true, true]);
    c.dispatchEvent(pointer('pointerleave', { pointerType: 'mouse' }));
    expect(a!.hasAttribute(sceneHighlight.RELATED_ATTR)).toBe(true); // pinned survives leaving

    d.click(); // another chip takes over
    expect(c.getAttribute('aria-pressed')).toBe('false');
    expect(a!.hasAttribute(sceneHighlight.RELATED_ATTR)).toBe(false);
    expect(b!.hasAttribute(sceneHighlight.RELATED_ATTR)).toBe(true);
    expect(ev.seen.at(-1)!.ids).toEqual([]); // DOM-only highlight: nothing in the scene

    d.click(); // unpin
    expect(b!.hasAttribute(sceneHighlight.RELATED_ATTR)).toBe(false);
    expect(d.getAttribute('aria-pressed')).toBe('false');
    cc();
    cd();
    expect(c.hasAttribute('aria-pressed')).toBe(false);
    ev.stop();
    expect(ctx.listeners.count()).toBe(0);
  });

  it('does nothing without ids', () => {
    ctx = setupBehaviorTest();
    const node = el('<div></div>');
    sceneHighlight.attach(node, {})();
    expect(ctx.listeners.count()).toBe(0);
  });
});

describe('glitch onReveal', () => {
  it('bursts once when first seen, then only on hover', () => {
    ctx = setupBehaviorTest();
    const io = stubIntersectionObserver();
    const node = el('<article>c</article>');
    const cleanup = glitch.attach(node, { onReveal: true });
    expect(node.hasAttribute(glitch.ACTIVE_ATTR)).toBe(false);
    io.trigger(node, true);
    expect(node.getAttribute(glitch.ACTIVE_ATTR)).toBe('on');
    vi.advanceTimersByTime(1000);
    expect(node.hasAttribute(glitch.ACTIVE_ATTR)).toBe(false);
    io.trigger(node, true); // disconnected after the first reveal
    expect(node.hasAttribute(glitch.ACTIVE_ATTR)).toBe(false);
    cleanup();
    expect(io.active()).toBe(0);
  });

  it('is silent under reduced motion', () => {
    ctx = setupBehaviorTest({ reduced: true });
    const io = stubIntersectionObserver();
    const node = el('<article>c</article>');
    const cleanup = glitch.attach(node, { onReveal: true });
    io.trigger(node, true);
    expect(node.hasAttribute(glitch.ACTIVE_ATTR)).toBe(false);
    cleanup();
  });
});

describe('hscroll', () => {
  it('shiftForItem centres an item and clamps to the strip', () => {
    expect(hscroll.shiftForItem(0, 400, 1200, 1000)).toBe(0);
    expect(hscroll.shiftForItem(1000, 400, 1200, 1000)).toBe(600);
    expect(hscroll.shiftForItem(2000, 400, 1200, 1000)).toBe(1000);
    expect(hscroll.shiftForItem(500, 400, 1200, -5)).toBe(0);
  });

  it('is inert without a track and leaves no listeners', () => {
    ctx = setupBehaviorTest();
    const node = el('<section></section>');
    hscroll.attach(node, {})();
    expect(ctx.listeners.count()).toBe(0);
    expect(node.hasAttribute(hscroll.STATE_ATTR)).toBe(false);
  });
});
