/** Pointer capability checks. Hover-driven effects only make sense with a precise hovering pointer. */
function matches(q: string): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(q).matches
    : false;
}

export const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';

/** Mouse/trackpad. False on touch-only devices (and without matchMedia). */
export function hasFinePointer(): boolean {
  return matches(FINE_POINTER_QUERY);
}
