/**
 * Live `prefers-reduced-motion` state (Brief §5). Behaviors, GSAP presets and the 3D camera read
 * this instead of each creating their own media query.
 */
import type { Cleanup } from '../behaviors/types';

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function query(): MediaQueryList | null {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(REDUCED_MOTION_QUERY)
    : null;
}

/** Current preference. Without matchMedia (SSR, old engines) motion is assumed allowed. */
export function prefersReducedMotion(): boolean {
  return query()?.matches ?? false;
}

/**
 * Subscribe to changes. `immediate` (default true) also calls `cb` with the current value.
 * Returns an unsubscribe function.
 */
export function onReducedMotionChange(
  cb: (reduced: boolean) => void,
  { immediate = true }: { immediate?: boolean } = {},
): Cleanup {
  const mql = query();
  if (immediate) cb(mql?.matches ?? false);
  if (!mql) return () => {};
  const listener = (e: MediaQueryListEvent) => cb(e.matches);
  mql.addEventListener('change', listener);
  return () => mql.removeEventListener('change', listener);
}
