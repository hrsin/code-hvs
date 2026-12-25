import { prefersReducedMotion } from '../../motion/reducedMotion';

/**
 * A few words that act out what they say (ADR-104): letters that stack up, a word that waves, a figure that is fast,
 * one that is counted, and one that loses a part of itself. `stack` and `wave` move the <i> elements in it, a letter each.
 */
export type Act = 'stack' | 'wave' | 'fast' | 'count' | 'fewer';

type Play = (el: HTMLElement) => () => void;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

const letters =
  (frames: (i: number) => Keyframe[], timing: (i: number) => KeyframeAnimationOptions): Play =>
  (el) => {
    const all = [...el.querySelectorAll('i')].map((c, i) => c.animate(frames(i), timing(i)));
    return () => all.forEach((a) => a.cancel());
  };
const whole =
  (frames: (text: string) => Keyframe[], timing: KeyframeAnimationOptions): Play =>
  (el) => {
    const a = el.animate(frames(el.textContent ?? ''), { ...timing, fill: 'backwards' });
    return () => a.cancel();
  };

/** How long the counting waits, and how long it takes (ms). */
const WAIT = 760;
const COUNT = 900;

const ACTS: Record<Act, Play> = {
  // each lands with its weight
  stack: letters(
    (i) => [
      { transform: `translateY(-1.35em) rotate(${i % 2 ? 9 : -7}deg)`, opacity: 0 },
      { opacity: 1, offset: 0.2 },
      { transform: 'none', offset: 0.6, easing: 'ease-out' },
      { transform: 'scaleY(0.78)', offset: 0.7 },
      { transform: 'scaleY(1.05)', offset: 0.86 },
      { transform: 'none', opacity: 1 },
    ],
    (i) => ({
      duration: 760,
      delay: 260 + i * 48,
      easing: 'cubic-bezier(0.6, 0, 0.9, 0.5)',
      fill: 'backwards',
    }),
  ),
  wave: letters(
    () => [
      { transform: 'none' },
      { transform: 'translateY(-0.16em) rotate(-6deg)' },
      { transform: 'translateY(0.03em) rotate(3deg)' },
      { transform: 'none' },
    ],
    (i) => ({ duration: 640, delay: 900 + i * 60, easing: 'ease-in-out' }),
  ),
  // too fast to stop in time
  fast: whole(
    () => [
      { transform: 'translateX(-130%) skewX(-30deg)', opacity: 0 },
      { transform: 'translateX(8px) skewX(-12deg)', opacity: 1, offset: 0.5 },
      { transform: 'none' },
    ],
    { duration: 620, delay: 700, easing: EASE },
  ),
  // "40%" fewer: it begins at the height it would have with them
  fewer: whole(
    (text) => {
      const before = `scaleY(${(1 / (1 - Math.min(90, parseInt(text) || 0) / 100)).toFixed(2)})`;
      return [{ transform: before }, { transform: before, offset: 0.45 }, { transform: 'none' }];
    },
    { duration: 1500, delay: WAIT, easing: 'cubic-bezier(0.6, 0, 0.2, 1)' },
  ),
  count: (el) => {
    const text = el.textContent ?? '';
    const [, digits = '0', rest = ''] = /^(\d+)(.*)$/.exec(text) ?? [];
    const start = performance.now() + WAIT;
    let raf = 0;
    const frame = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / COUNT));
      el.textContent = p < 1 ? `${Math.round(+digits * (1 - (1 - p) ** 3))}${rest}` : text;
      if (p < 1) raf = requestAnimationFrame(frame);
    };
    el.textContent = `0${rest}`;
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      el.textContent = text;
    };
  },
};

/** Plays it once. The function returned ends it, finished. */
export const playAct = (el: HTMLElement, act: Act): (() => void) =>
  prefersReducedMotion() ? () => {} : ACTS[act](el);
