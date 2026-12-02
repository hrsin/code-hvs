/** Helpers shared by behaviors: option coercion (opts come from untrusted JSON) and state checks. */
import { durMs } from '@design/generated/tokens';
import { prefersReducedMotion } from '../motion/reducedMotion';

export function num(value: unknown, fallback: number, min = -Infinity, max = Infinity): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

export function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

export function str(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}

/** A token duration in ms, or 0 when the user prefers reduced motion. */
export function motionMs(key: keyof typeof durMs): number {
  return prefersReducedMotion() ? 0 : durMs[key];
}

/** Disabled controls get no effects (Brief §6: "no glow" etc.). */
export function isDisabled(el: Element): boolean {
  return el.matches(':disabled, [aria-disabled="true"]');
}
