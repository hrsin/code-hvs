/**
 * Covered-canvas detection (Brief §7.5: "the loop pauses when … the canvas is fully covered").
 * Elements that can cover the whole viewport opt in with `data-scene-cover` (the mobile menu
 * panel, the AI terminal's phone sheet). One counts as covering only while its box contains the
 * canvas's box and it is visible and fully opaque (own opacity and background alpha). So a fading
 * menu, a desktop-size terminal panel or a translucent sheet never freezes the scene.
 * The check is geometry-based on purpose: no component has to tell the scene about its state.
 */
export const COVER_ATTR = 'data-scene-cover';

/** State changes that can start or end a cover; `style`/`class` are left out (GSAP writes them per frame). */
const WATCHED_ATTRS = ['hidden', 'inert', 'open', 'data-open', 'data-menu-open', COVER_ATTR];

/** Alpha of a computed colour: rgb()/rgba(), or the modern `… / a` syntax; keywords. */
export function colorAlpha(color: string): number {
  const c = color.trim().toLowerCase();
  if (c === 'transparent' || c === '') return 0;
  const slash = /\/\s*([\d.]+)(%?)\s*\)$/.exec(c);
  if (slash) return parseFloat(slash[1]!) / (slash[2] ? 100 : 1);
  const rgba = /^rgba?\(([^)]*)\)$/.exec(c);
  if (rgba) {
    const parts = rgba[1]!.split(/[\s,]+/).filter(Boolean);
    return parts.length >= 4 ? parseFloat(parts[3]!) : 1;
  }
  return 1;
}

type Box = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>;

/** Whether `el` alone hides all of `target` (a box, e.g. the canvas's) behind it. */
export function coversBox(el: Element, target: Box, win: Window = window): boolean {
  const cs = win.getComputedStyle(el);
  if (cs.display === 'none' || cs.visibility !== 'visible') return false;
  if (parseFloat(cs.opacity || '1') < 1 || colorAlpha(cs.backgroundColor) < 1) return false;
  const r = el.getBoundingClientRect();
  return (
    r.left <= target.left &&
    r.top <= target.top &&
    r.right >= target.right &&
    r.bottom >= target.bottom
  );
}

export interface CoverWatch {
  /** Re-check now (also runs on its own after DOM, transition and size changes). */
  check(): void;
  dispose(): void;
}

/** Calls `onChange(true)` when a `[data-scene-cover]` element hides all of `target`, `false` after. */
export function createCoverWatch(
  target: Element,
  onChange: (covered: boolean) => void,
): CoverWatch {
  const doc = target.ownerDocument;
  const win = doc.defaultView ?? window;
  let covered = false;
  let frame = 0;

  const check = () => {
    frame = 0;
    const box = target.getBoundingClientRect();
    const covers = [...doc.querySelectorAll(`[${COVER_ATTR}]`)];
    const now = box.width > 0 && covers.some((el) => coversBox(el, box, win));
    if (now === covered) return;
    covered = now;
    onChange(now);
  };
  // Batch bursts of mutations and transition ends into one check per frame.
  const schedule = () => {
    if (!frame) frame = win.requestAnimationFrame(check);
  };

  const mo = new MutationObserver(schedule);
  mo.observe(doc.documentElement, {
    subtree: true,
    childList: true, // a covering element removed by a page swap
    attributes: true,
    attributeFilter: WATCHED_ATTRS,
  });
  // Opacity fades end after the attribute flip: re-check when they settle.
  const events = ['transitionend', 'transitioncancel', 'animationend'] as const;
  for (const type of events) doc.addEventListener(type, schedule, true);
  win.addEventListener('resize', schedule);
  schedule();

  return {
    check,
    dispose() {
      mo.disconnect();
      for (const type of events) doc.removeEventListener(type, schedule, true);
      win.removeEventListener('resize', schedule);
      if (frame) win.cancelAnimationFrame(frame);
      frame = 0;
      if (covered) onChange((covered = false));
    },
  };
}
