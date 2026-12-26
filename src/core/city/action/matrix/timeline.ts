// What a pressed matrix key shows at `e` seconds after the press. Pure, so it is unit-tested and frame-exact:
// the rain floods in, a band slides in, the first word decodes letter by letter, the letters slide and re-scramble
// into the second word (when there is one), then dissolve, the rain fades and the dot label comes back.
import { cl, eq, hsh, seg } from './math';

/** the characters the rain and the scramble are made of */
export const GLYPHS = '0123456789ABCDEFXZ<>=+*#$%&@';
/** a press plays out in this many seconds; another press before then is ignored */
export const PRESS_LOCK = 3.6;

/** the press's envelopes, each 0–1 */
export function envelope(e: number) {
  if (e < 0) return { out: 0, rain: 0, dots: 1, speed: 1, band: 0, flash: 0, breathe: 0 };
  const out = eq(seg(e, 2.6, 0.9)); // the return to rest
  return {
    out,
    rain: seg(e, 0, 0.15) * (1 - 0.45 * seg(e, 1.9, 0.5)) * (1 - out),
    dots: Math.max(1 - seg(e, 0, 0.15), eq(seg(e, 2.95, 0.6))),
    speed: 1 + 1.2 * seg(e, 0, 0.3) * (1 - out),
    band: cl((e - 0.3) / 0.4) * (1 - out),
    flash: 0.22 * Math.exp(-7 * e),
    breathe: e > 0.8 ? (0.5 + 0.5 * Math.sin((e - 0.8) * 4)) * (1 - out) : 0,
  };
}

export interface Slot {
  /** its place in the word */
  i: number;
  /** centre, in letter pitches from the key's middle */
  x: number;
  ch: string;
  /** 0–1 */
  a: number;
  /** locked on its letter (glows and pulses) rather than scrambling */
  done: boolean;
}

/** The decoded letters at `e`; `t` (the clock) picks the scramble glyphs. Words are shown in capitals. */
export function slots(e: number, t: number, first: string, second?: string): Slot[] {
  if (e <= 0.3 || e >= 3.5) return [];
  const A = [...first.toUpperCase()];
  const B = second ? [...second.toUpperCase()] : null;
  const n1 = A.length;
  const n2 = B?.length ?? n1;
  const m = B ? eq(seg(e, 1.4, 0.5)) : 0;
  const out: Slot[] = [];
  for (let i = 0; i < Math.max(n1, n2); i++) {
    const xa = i - (n1 - 1) / 2;
    const xb = i - (n2 - 1) / 2;
    const x = i >= n1 ? xb : i >= n2 ? xa : xa + (xb - xa) * m;
    let a: number;
    let done: boolean;
    let ch: string | undefined;
    if (!B || e < 1.4) {
      if (i >= n1) continue;
      const st = 0.35 + i * 0.05;
      if (e < st) continue;
      a = cl((e - st) / 0.12);
      done = e >= 0.6 + i * 0.08;
      ch = A[i];
    } else {
      const st = 1.4 + i * 0.04;
      a = i >= n1 ? cl((e - st) / 0.15) : i >= n2 ? 1 - seg(e, 1.4, 0.3) : 1;
      done = i < n2 && e >= 1.65 + i * 0.08;
      ch = B[i];
    }
    const os = 2.6 + i * 0.05;
    if (e > os) {
      done = false;
      a *= 1 - seg(e, os, 0.45);
    }
    if (done && ch === ' ') continue; // a locked space is a gap
    if (a <= 0.01) continue;
    if (!done || !ch) ch = GLYPHS[Math.floor(hsh(i, 9, Math.floor(t * 22)) * GLYPHS.length)]!;
    out.push({ i, x, ch, a, done });
  }
  return out;
}

/** Seconds after a press when its last word has fully locked: when a link may follow. */
export function settled(first: string, second?: string): number {
  return second ? 1.65 + 0.08 * ([...second].length - 1) : 0.6 + 0.08 * ([...first].length - 1);
}
