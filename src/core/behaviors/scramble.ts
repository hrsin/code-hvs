/**
 * scramble: HUD "decode" effect. Characters cycle through glyphs and settle left to right.
 * The real text stays in a visually-hidden span for assistive tech; the animated copy is
 * aria-hidden. Target: the element itself, or a `[data-scramble-target]` child (e.g. a button
 * label). Plain-text targets only. Disabled under reduced motion.
 * Opts: trigger 'hover' | 'reveal' | 'load' | 'loader' (default 'hover'; hover also fires on
 * keyboard focus; 'loader' runs once the boot loader has exited, or at once if there is none),
 * duration ms (default --dur-slow), chars (glyph set).
 */
import { durMs } from '@design/generated/tokens';
import { introSkipped, whenLoaderDone } from '../motion/loaderSignal';
import { prefersReducedMotion } from '../motion/reducedMotion';
import { devWarn } from '../utils/env';
import { hasFinePointer } from '../utils/media';
import { cancelFrame, requestFrame } from '../utils/raf';
import { num, oneOf, str } from './opts';
import { noop, type Cleanup } from './types';

export const name = 'scramble';
const TRIGGERS = ['hover', 'reveal', 'load', 'loader'] as const;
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
  // Frames rewrite this one Text node's data, never replace it: WebKit drops a click whose
  // mousedown node left the DOM before mouseup, so hover-then-click on a scrambling button
  // was lost in Safari (phase 10 T5).
  const glyphs = document.createTextNode(text);
  visual.append(glyphs);
  target.replaceChildren(srText, visual);

  let frame = 0;
  let start = 0;
  // Random glyphs have other widths and can re-wrap a block heading; hold its box while running so
  // the scramble never shifts layout (CLS).
  const lockBox = () => {
    if (getComputedStyle(target).display === 'inline') return;
    target.style.height = `${target.getBoundingClientRect().height}px`;
  };
  const unlockBox = () => target.style.removeProperty('height');
  const tick = (now: number) => {
    const p = (now - start) / duration;
    glyphs.data = p >= 1 ? text : scrambleFrame(text, p, chars);
    frame = p >= 1 ? 0 : requestFrame(tick);
    if (!frame) unlockBox();
  };
  const run = () => {
    if (frame || prefersReducedMotion()) return;
    lockBox();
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
  } else if (trigger === 'loader') {
    // A late loader (slow network) means the text was already read: no intro scramble.
    if (!introSkipped()) cleanups.push(whenLoaderDone(run));
  } else {
    run();
  }

  return () => {
    cleanups.forEach((c) => c());
    cancelFrame(frame);
    frame = 0;
    unlockBox();
    target.textContent = text;
  };
}
