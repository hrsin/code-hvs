/**
 * Boot-sequence loader motion (Brief §8.1). Plays the intro (monogram stroke draw, mono lines
 * "typing" via a stepped clip), keeps the progress bar on the progress source, and once progress
 * reaches 1 plays the exit: content fades, two shutter halves split away, the loader hides.
 * Timing policy (min/max time, skip) belongs to the caller's progress source (loaderController).
 *
 * Hooks inside `el`: `[data-loader-mono] path` (pathLength=1), `[data-loader-line]`,
 * `[data-loader-bar]` (scaleX), `[data-loader-pct]`, `[data-loader-content]`,
 * `[data-loader-shutter]` ×2 (top, bottom).
 */
import { gsap } from 'gsap';
import { clamp } from '../utils/math';
import { dur, ease } from './easing';
import { settledHandle, type MotionHandle, type ProgressSource } from './handle';
import { prefersReducedMotion } from './reducedMotion';

export interface LoaderSequenceOpts {
  /** repeat visit: no intro, quick exit */
  short?: boolean;
}

export function loaderSequence(
  el: HTMLElement | null,
  progress: ProgressSource,
  { short = false }: LoaderSequenceOpts = {},
): MotionHandle {
  if (!el) return settledHandle();
  const reduced = prefersReducedMotion();
  const all = <T extends Element>(s: string) => [...el.querySelectorAll<T>(s)];
  const paths = all<SVGPathElement>('[data-loader-mono] path');
  const lines = all<HTMLElement>('[data-loader-line]');
  const shutters = all<HTMLElement>('[data-loader-shutter]');
  const bar = el.querySelector<HTMLElement>('[data-loader-bar]');
  const pct = el.querySelector<HTMLElement>('[data-loader-pct]');
  const content = el.querySelector<HTMLElement>('[data-loader-content]');

  let resolve!: () => void;
  let settled = false;
  const finished = new Promise<void>((r) => (resolve = r));
  const settle = () => {
    if (settled) return;
    settled = true;
    resolve();
  };

  const intro = gsap.timeline();
  if (reduced || short) {
    gsap.set(paths, { strokeDashoffset: 0 });
    gsap.set(lines, { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' });
  } else {
    intro
      .fromTo(
        paths,
        { strokeDashoffset: 1 },
        {
          strokeDashoffset: 0,
          duration: dur('cinematic'),
          ease: ease('out'),
          stagger: dur('instant'),
        },
      )
      .fromTo(
        lines,
        { opacity: 0, clipPath: 'inset(0% 100% 0% 0%)' },
        {
          opacity: 1,
          clipPath: 'inset(0% 0% 0% 0%)',
          duration: dur('slow'),
          ease: 'steps(24)',
          stagger: dur('base'),
        },
        dur('base'),
      );
  }

  let outro: gsap.core.Timeline | null = null;
  let exiting = false;
  let unsubscribe: (() => void) | null = null;

  const setBar = (p: number) => {
    if (bar) {
      gsap.to(bar, {
        scaleX: p,
        duration: reduced ? 0 : dur('base'),
        ease: ease('out'),
        overwrite: true,
      });
    }
    if (pct) pct.textContent = `${Math.round(p * 100)}%`;
  };

  const exit = () => {
    intro.progress(1);
    const tl = gsap.timeline({ onComplete: settle });
    if (reduced) {
      tl.to(el, { autoAlpha: 0, duration: dur('fast'), ease: 'none' });
    } else {
      const fade = short ? dur('fast') : dur('base');
      if (content) tl.to(content, { autoAlpha: 0, duration: fade, ease: ease('out') });
      const [top, bottom] = shutters;
      const split = { duration: short ? dur('base') : dur('slow'), ease: ease('in-out') };
      if (top) tl.to(top, { yPercent: -100, ...split }, '>');
      if (bottom) tl.to(bottom, { yPercent: 100, ...split }, '<');
      tl.set(el, { autoAlpha: 0 });
    }
    outro = tl;
  };

  const onProgress = (raw: number) => {
    if (exiting) return;
    const p = clamp(Number.isFinite(raw) ? raw : 0, 0, 1);
    setBar(p);
    if (p < 1) return;
    exiting = true;
    unsubscribe?.();
    exit();
  };

  unsubscribe = progress.subscribe(onProgress);
  // The source may have reported 1 synchronously, before `unsubscribe` existed.
  if (exiting) unsubscribe();

  return {
    finished,
    kill: () => {
      if (settled) return;
      unsubscribe?.();
      intro.kill();
      outro?.kill();
      // Never leave the loader covering the page.
      gsap.set(el, { autoAlpha: 0 });
      settle();
    },
  };
}
