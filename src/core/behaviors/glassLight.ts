/**
 * glassLight (ADR-079): the pointer lights a stage of glass cards. Sets `--mx/--my` (px, on the
 * stage, for the dot grid's glow) and `--rx/--ry` (px, on each card, for its rim light), and tilts
 * the card under the pointer through `--tilt-x/--tilt-y`. Cards are `opts.cards` (a selector,
 * default `.lab-card`) inside the stage. Fine pointers only; no tilt under reduced motion.
 * Opts: cards (selector), max (tilt deg, default 3).
 */
import { prefersReducedMotion } from '../motion/reducedMotion';
import { hasFinePointer } from '../utils/media';
import { clamp } from '../utils/math';
import { cancelFrame, requestFrame } from '../utils/raf';
import { num } from './opts';
import { noop, type Cleanup } from './types';

export const name = 'glassLight';
const CARD_PROPS = ['--rx', '--ry', '--tilt-x', '--tilt-y'] as const;

export interface GlassLightOpts {
  cards: string;
  max: number;
}

/** Tilt (deg) for a pointer at shares (px, py) of a card: the top edge tips away at the top. */
export function tiltFor(px: number, py: number, max: number): [x: number, y: number] {
  return [(0.5 - clamp(py, 0, 1)) * 2 * max, (clamp(px, 0, 1) - 0.5) * 2 * max];
}

export function attach(el: HTMLElement, opts: Partial<GlassLightOpts> = {}): Cleanup {
  if (!hasFinePointer()) return noop;
  const selector = typeof opts.cards === 'string' && opts.cards ? opts.cards : '.lab-card';
  const max = num(opts.max, 3, 0, 12);
  let frame = 0;
  let x = 0;
  let y = 0;

  const apply = () => {
    frame = 0;
    const stage = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${(x - stage.left).toFixed(0)}px`);
    el.style.setProperty('--my', `${(y - stage.top).toFixed(0)}px`);
    el.style.setProperty('--lit', '1');
    const still = prefersReducedMotion();
    for (const card of el.querySelectorAll<HTMLElement>(selector)) {
      const r = card.getBoundingClientRect();
      if (!r.width || !r.height) continue; // in the hidden side
      card.style.setProperty('--rx', `${(x - r.left).toFixed(0)}px`);
      card.style.setProperty('--ry', `${(y - r.top).toFixed(0)}px`);
      const over = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      if (over && !still) {
        const [tx, ty] = tiltFor((x - r.left) / r.width, (y - r.top) / r.height, max);
        card.style.setProperty('--tilt-x', `${tx.toFixed(2)}deg`);
        card.style.setProperty('--tilt-y', `${ty.toFixed(2)}deg`);
      } else {
        card.style.removeProperty('--tilt-x');
        card.style.removeProperty('--tilt-y');
      }
    }
  };
  const onMove = (e: PointerEvent) => {
    x = e.clientX;
    y = e.clientY;
    if (!frame) frame = requestFrame(apply);
  };
  const reset = () => {
    cancelFrame(frame);
    frame = 0;
    el.style.removeProperty('--lit');
    for (const card of el.querySelectorAll<HTMLElement>(selector))
      CARD_PROPS.forEach((p) => card.style.removeProperty(p));
  };

  el.addEventListener('pointermove', onMove, { passive: true });
  el.addEventListener('pointerleave', reset);
  return () => {
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerleave', reset);
    reset();
    ['--mx', '--my'].forEach((p) => el.style.removeProperty(p));
  };
}
