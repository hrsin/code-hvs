/** In localStorage: when the gates (ADR-138) last opened in this browser. */
export const ARRIVED_KEY = 'hvs:arrived';
/** Whoever has seen them in the last 30 days goes straight to the page (ADR-146). */
export const ARRIVED_FOR = 30 * 24 * 60 * 60 * 1000;

/**
 * Should this visit begin with the opening? Only at the front door, and never for someone who saw it a short time ago, for
 * a link to a section or for people who asked for less motion. Runs before the first paint, inlined as its own source
 * (CityLayout), so it must use nothing but its arguments: the first picture to load depends on it (`data-arrive`, main.tsx).
 */
export function bootArrival(win: Window, key: string, forMs: number): void {
  if (win.location.pathname !== '/' || win.location.hash.length > 1) return;
  if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try {
    if (Date.now() - Number(win.localStorage.getItem(key)) < forMs) return;
  } catch {
    return; // nothing can be remembered, and it must not play on every visit
  }
  win.document.documentElement.dataset.arrive = '';
}

/**
 * Asks for the picture of the first view at once, before the app that shows it (Still.tsx) has loaded: the gates open onto
 * it. Inlined like the one above, after the time of day is known. `fine`: the media query of a mouse.
 */
export function bootPicture(win: Window, fine: string): void {
  if (win.location.pathname !== '/' || win.location.hash.length > 1) return;
  const doc = win.document;
  const load = (): void => {
    const link = doc.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.fetchPriority = 'high';
    const shape = win.matchMedia(fine).matches ? 'wide' : 'tall';
    link.href = `/stills/hero-${doc.documentElement.dataset.mood}-${shape}.webp`;
    doc.head.append(link);
  };
  const { siteTheme } = win as Window & { siteTheme?: Promise<void> };
  if (siteTheme) void siteTheme.then(load);
  else load();
}
