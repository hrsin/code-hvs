/**
 * counter: count up to the element's own value when it scrolls into view ("20x", "190+", "60%",
 * "1,200", "3.5k"). The final text is always exactly the original; assistive tech reads the real
 * value from a visually-hidden copy while the animated copy is aria-hidden. Off under reduced
 * motion (the value is simply shown). Opts: from (0), duration ms (default --dur-cinematic × 2).
 */
import { durMs } from '@design/generated/tokens';
import { prefersReducedMotion } from '../motion/reducedMotion';
import { cancelFrame, requestFrame } from '../utils/raf';
import { num } from './opts';
import { noop, type Cleanup } from './types';

export const name = 'counter';

export interface CountParts {
  prefix: string;
  value: number;
  decimals: number;
  grouped: boolean;
  suffix: string;
}

export interface CounterOpts {
  from: number;
  duration: number;
}

/** Split "≈1,200+ units" into prefix/number/suffix. Returns null if there is no number. */
export function parseCount(text: string): CountParts | null {
  const m = /^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/s.exec(text.trim());
  if (!m) return null;
  const [, prefix = '', digits = '', suffix = ''] = m;
  return {
    prefix,
    value: Number(digits.replace(/,/g, '')),
    decimals: digits.includes('.') ? (digits.split('.')[1]?.length ?? 0) : 0,
    grouped: digits.includes(','),
    suffix,
  };
}

export function formatCount(parts: CountParts, value: number): string {
  const n = value.toLocaleString('en-US', {
    minimumFractionDigits: parts.decimals,
    maximumFractionDigits: parts.decimals,
    useGrouping: parts.grouped,
  });
  return `${parts.prefix}${n}${parts.suffix}`;
}

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

export function attach(el: HTMLElement, opts: Partial<CounterOpts> = {}): Cleanup {
  const text = el.textContent?.trim() ?? '';
  const parts = parseCount(text);
  if (!parts || el.children.length > 0 || prefersReducedMotion()) return noop;
  if (typeof IntersectionObserver === 'undefined') return noop;
  const from = num(opts.from, 0, -1e9, parts.value);
  const duration = num(opts.duration, durMs.cinematic * 2, 100, 10_000);

  const srText = document.createElement('span');
  srText.className = 'visually-hidden';
  srText.textContent = text;
  const visual = document.createElement('span');
  visual.setAttribute('aria-hidden', 'true');
  visual.textContent = formatCount(parts, from);
  // Keep the final width reserved so counting never shifts layout.
  visual.style.display = 'inline-block';
  visual.style.minWidth = `${text.length}ch`;
  el.replaceChildren(srText, visual);

  let frame = 0;
  let start = 0;
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    visual.textContent =
      t >= 1 ? text : formatCount(parts, from + (parts.value - from) * easeOutCubic(t));
    frame = t >= 1 ? 0 : requestFrame(tick);
  };

  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    if (prefersReducedMotion()) {
      visual.textContent = text;
      return;
    }
    start = performance.now();
    frame = requestFrame(tick);
  });
  io.observe(el);

  return () => {
    io.disconnect();
    cancelFrame(frame);
    el.textContent = text;
  };
}
