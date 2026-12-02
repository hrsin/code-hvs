/**
 * Token easings for GSAP. The design tokens hold CSS `cubic-bezier()` strings; GSAP's CustomEase
 * accepts the same four numbers, so JS and CSS motion share one curve definition.
 */
import { gsap } from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import { durMs, tokens } from '@design/generated/tokens';

export type EaseToken = keyof typeof tokens.ease;

const NAMES: Record<EaseToken, string> = {
  out: 'hvsOut',
  'in-out': 'hvsInOut',
  snap: 'hvsSnap',
  linear: 'none',
};

const FALLBACK: Record<EaseToken, string> = {
  out: 'expo.out',
  'in-out': 'power3.inOut',
  snap: 'back.out(1.7)',
  linear: 'none',
};

/** `cubic-bezier(0.16, 1, 0.3, 1)` → `0.16,1,0.3,1`; null for anything else (e.g. `linear`). */
export function bezierPoints(css: string): string | null {
  const m = /^cubic-bezier\(([^)]+)\)$/.exec(css.trim());
  if (!m) return null;
  const nums = m[1]!.split(',').map((n) => Number(n.trim()));
  return nums.length === 4 && nums.every(Number.isFinite) ? nums.join(',') : null;
}

let registered = false;
const available = new Set<EaseToken>(['linear']);

function register(): void {
  if (registered) return;
  registered = true;
  gsap.registerPlugin(CustomEase);
  for (const key of Object.keys(NAMES) as EaseToken[]) {
    const pts = bezierPoints(tokens.ease[key]);
    if (!pts) continue;
    try {
      CustomEase.create(NAMES[key], pts);
      available.add(key);
    } catch {
      // A malformed curve falls back to the closest built-in ease below.
    }
  }
}

/** GSAP ease name for a token (registers the custom eases on first use). */
export function ease(key: EaseToken): string {
  register();
  return available.has(key) ? NAMES[key] : FALLBACK[key];
}

/** Token duration in seconds (GSAP's unit). */
export function dur(key: keyof typeof durMs): number {
  return durMs[key] / 1000;
}

/** Test helper. */
export function resetEasesForTests(): void {
  registered = false;
  available.clear();
  available.add('linear');
}
