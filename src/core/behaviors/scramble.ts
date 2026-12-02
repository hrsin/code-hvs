/**
 * scramble: HUD "decode" effect. Characters cycle through glyphs and settle left to right.
 * The real text stays in a visually-hidden span for assistive tech; the animated copy is
 * aria-hidden. Target: the element itself, or a `[data-scramble-target]` child (e.g. a button
 * label). Plain-text targets only. Disabled under reduced motion.
 * Opts: trigger 'hover' | 'reveal' | 'load' (default 'hover'; hover also fires on keyboard focus),
 * duration ms (default --dur-slow), chars (glyph set).
 */
import { durMs } from '@design/generated/tokens';
import { prefersReducedMotion } from '../motion/reducedMotion';
import { devWarn } from '../utils/env';
import { hasFinePointer } from '../utils/media';
import { cancelFrame, requestFrame } from '../utils/raf';
import { num, oneOf, str } from './opts';
import { noop, type Cleanup } from './types';

export const name = 'scramble';
const TRIGGERS = ['hover', 'reveal', 'load'] as const;
const DEFAULT_CHARS = '▮▯<>/\\_-=+*#01';

export interface ScrambleOpts {
  trigger: (typeof TRIGGERS)[number];
  duration: number;
  chars: string;
}

/** Pure frame function: `progress` 0..1 → text with the unsettled tail randomised. */
export function scrambleFrame(text: string, progress: number, chars: string, rand = Math.random) {
  const settled = Math.floor(text.length * Math.min(1, Math.max(0, progress)));
  let out = text.slice(0, settled);
  for (let i = settled; i < text.length; i++) {
    const c = text[i] as string;
    out += /\s/.test(c) ? c : (chars[Math.floor(rand() * chars.length)] ?? c);
  }
  return out;
}

export function attach(el: HTMLElement, opts: Partial<ScrambleOpts> = {}): Cleanup {
  if (prefersReducedMotion()) return noop;
  const target = el.querySelector<HTMLElement>('[data-scramble-target]') ?? el;
  if (target.children.length > 0) {
    devWarn('scramble needs a plain-text target', target);
    return noop;
  }
  const trigger = oneOf(opts.trigger, TRIGGERS, 'hover');
  // Hover-only on touch would just garble text on tap; keyboard focus still triggers it.
  const hover = trigger === 'hover' && hasFinePointer();
  if (trigger === 'hover' && !hover && !el.matches('a, button, [tabindex]')) return noop;
  const duration = num(opts.duration, durMs.slow, 50, 3000);
  const chars = str(opts.chars, DEFAULT_CHARS);

  const text = target.textContent ?? '';
  const srText = document.createElement('span');
  srText.className = 'visually-hidden';
  srText.textContent = text;
  const visual = document.createElement('span');
  visual.setAttribute('aria-hidden', 'true');
  visual.textContent = text;
  target.replaceChildren(srText, visual);

  let frame = 0;
  let start = 0;
  const tick = (now: number) => {
    const p = (now - start) / duration;
    visual.textContent = p >= 1 ? text : scrambleFrame(text, p, chars);
    frame = p >= 1 ? 0 : requestFrame(tick);
  };
  const run = () => {
    if (frame || prefersReducedMotion()) return;
    start = performance.now();
    frame = requestFrame(tick);
  };

  const cleanups: Cleanup[] = [];
  if (trigger === 'hover') {
    if (hover) el.addEventListener('pointerenter', run);
    el.addEventListener('focusin', run);
    cleanups.push(() => {
      el.removeEventListener('pointerenter', run);
      el.removeEventListener('focusin', run);
    });
  } else if (trigger === 'reveal' && typeof IntersectionObserver !== 'undefined') {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        run();
      }
    });
    io.observe(el);
    cleanups.push(() => io.disconnect());
  } else {
    run();
  }

  return () => {
    cleanups.forEach((c) => c());
    cancelFrame(frame);
    frame = 0;
    target.textContent = text;
  };
}
