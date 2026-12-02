/**
 * Route-transition motion presets (Brief §8.2), framework-free GSAP timelines. Durations and
 * easings come from the design tokens. Every preset returns a MotionHandle; under
 * `prefers-reduced-motion` each swaps to an opacity-only variant (no movement, no wipe).
 * `loaderSequence` lives in ./loaderSequence and is re-exported here.
 */
import { gsap } from 'gsap';
import { prefersReducedMotion } from './reducedMotion';
import { dur, ease } from './easing';
import { fromTimeline, settledHandle, spacePx, type MotionHandle } from './handle';

export type { MotionHandle, ProgressSource } from './handle';
export { loaderSequence } from './loaderSequence';

const CLEAR = 'opacity,visibility,transform,clipPath';

/** Outgoing page: fade and slide up 24px (`--space-6`). */
export function pageLeave(el: HTMLElement | null): MotionHandle {
  if (!el) return settledHandle();
  const tl = gsap.timeline();
  if (prefersReducedMotion()) {
    tl.to(el, { opacity: 0, duration: dur('fast'), ease: ease('linear') });
  } else {
    tl.to(el, { opacity: 0, y: -spacePx('6'), duration: dur('base'), ease: ease('in-out') });
  }
  // Killed (another navigation took over): content must never stay hidden.
  return fromTimeline(tl, () => gsap.set(el, { clearProps: CLEAR }));
}

/** What staggers in: `[data-enter]` items if the page marks any, else the page's top blocks. */
export function enterTargets(el: HTMLElement): HTMLElement[] {
  const marked = [...el.querySelectorAll<HTMLElement>('[data-enter]')];
  if (marked.length) return marked.slice(0, 12);
  let blocks = [...el.children] as HTMLElement[];
  if (blocks.length === 1 && blocks[0]!.children.length) {
    blocks = [...blocks[0]!.children] as HTMLElement[];
  }
  return blocks.slice(0, 12);
}

/** Incoming page: blocks rise 24px and fade in with a short stagger; props cleared afterwards. */
export function pageEnter(el: HTMLElement | null): MotionHandle {
  if (!el) return settledHandle();
  const targets = enterTargets(el);
  const all = [el, ...targets];
  const restore = () => gsap.set(all, { clearProps: CLEAR });
  const tl = gsap.timeline();
  if (prefersReducedMotion() || !targets.length) {
    tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: dur('fast'), ease: ease('linear') });
  } else {
    gsap.set(el, { opacity: 1 });
    tl.fromTo(
      targets,
      { opacity: 0, y: spacePx('6') },
      {
        opacity: 1,
        y: 0,
        duration: dur('slow'),
        ease: ease('out'),
        stagger: dur('instant') / 2,
      },
    );
  }
  // Leave no inline styles behind: content ends exactly as authored.
  tl.call(restore);
  return fromTimeline(tl, restore);
}

export type WipeDirection = 'in' | 'out';

/**
 * Full-screen overlay wipe. `in` sweeps the overlay across to cover the page; `out` continues the
 * sweep off the far side and hides it. `reverse` (browser back) mirrors the sweep direction.
 */
export function overlayWipe(
  el: HTMLElement | null,
  direction: WipeDirection,
  { reverse = false }: { reverse?: boolean } = {},
): MotionHandle {
  if (!el) return settledHandle();
  const hide = () => gsap.set(el, { autoAlpha: 0, clearProps: 'clipPath' });
  const tl = gsap.timeline();
  el.dataset.wipe = direction;
  el.dataset.reverse = String(reverse);

  if (prefersReducedMotion()) {
    if (direction === 'in') {
      tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: dur('fast'), ease: 'none' });
    } else {
      tl.to(el, { autoAlpha: 0, duration: dur('fast'), ease: 'none' });
    }
  } else {
    const full = 'inset(0% 0% 0% 0%)';
    const left = 'inset(0% 100% 0% 0%)'; // collapsed onto the left edge
    const right = 'inset(0% 0% 0% 100%)'; // collapsed onto the right edge
    const [start, end] = reverse ? [right, left] : [left, right];
    if (direction === 'in') {
      tl.set(el, { autoAlpha: 1 }).fromTo(
        el,
        { clipPath: start },
        { clipPath: full, duration: dur('base'), ease: ease('in-out') },
      );
    } else {
      tl.fromTo(
        el,
        { clipPath: full },
        { clipPath: end, duration: dur('base'), ease: ease('in-out') },
      ).set(el, { autoAlpha: 0, clearProps: 'clipPath' });
    }
  }
  // A killed wipe never leaves the overlay covering the page.
  return fromTimeline(tl, hide);
}

/**
 * Reduced-motion camera change (Brief §7.2): the scene dips out, `cut` runs while it is hidden,
 * then it fades back. Opacity only, so it is safe under `prefers-reduced-motion`.
 */
export function fadeCut(el: HTMLElement | null, cut: () => void): MotionHandle {
  if (!el) {
    cut();
    return settledHandle();
  }
  let done = false;
  const once = () => {
    if (done) return;
    done = true;
    cut();
  };
  const tl = gsap.timeline();
  tl.to(el, { opacity: 0, duration: dur('fast'), ease: ease('linear') })
    .call(once)
    .to(el, { opacity: 1, duration: dur('base'), ease: ease('linear') });
  // Killed midway: still land on the new view, fully visible.
  return fromTimeline(tl, () => {
    once();
    gsap.set(el, { clearProps: 'opacity' });
  });
}
