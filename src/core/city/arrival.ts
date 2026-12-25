/** In sessionStorage: the opening (ADR-104) has played in this tab. */
export const ARRIVED_KEY = 'hvs:arrived';

/**
 * Should this visit begin with the opening? Once per tab, only at the front door, and never for a link to a section
 * or for people who asked for less motion. Runs before the first paint, inlined as its own source (CityLayout), so
 * it must use nothing but its arguments: the first picture to load depends on it (`data-arrive`, main.tsx).
 */
export function bootArrival(win: Window, key: string): void {
  if (win.location.pathname !== '/' || win.location.hash.length > 1) return;
  if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try {
    if (win.sessionStorage.getItem(key)) return;
  } catch {
    return; // nothing can be remembered, and it must not play on every visit
  }
  win.document.documentElement.dataset.arrive = '';
}
