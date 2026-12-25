// Day or night, as the page and the server both need to know it. The switch itself is src/ui/city/ui/theme.ts.

/** What the page wears, and what the site's default can be. */
export type SiteTheme = 'day' | 'night';
/** The light in the city, which a visitor can choose. Dusk wears the night's colours. */
export type CityMood = SiteTheme | 'dusk';

/** Where the visitor's choice is kept. Nothing kept means the site's default (ADR-096). */
export const THEME_KEY = 'neon-deck:theme';

/** The browser's own bars take the page's ground colour (--ink in styles.css). */
export const THEME_INK = { day: '#eef2f5', night: '#05040a' };

/** Where a visitor with no choice asks for the site's default. */
export const THEME_URL = '/api/theme';

/** How long such a visitor's first paint may wait for the answer before it is day. */
export const THEME_WAIT_MS = 800;

export const parseTheme = (value: unknown): SiteTheme | null =>
  value === 'day' || value === 'night' ? value : null;

/** The visitor's own choice always wins; then the site's default; then day. */
export const resolveMood = (chosen: unknown, fallback: unknown): CityMood =>
  chosen === 'dusk' ? 'dusk' : (parseTheme(chosen) ?? parseTheme(fallback) ?? 'day');

export const themeOf = (mood: CityMood): SiteTheme => (mood === 'day' ? 'day' : 'night');

export interface ThemeBoot {
  key: string;
  url: string;
  waitMs: number;
  ink: typeof THEME_INK;
}

/**
 * Runs before the first paint, inlined into every public page as its own source (CityLayout), so it
 * must use nothing but its arguments. With a choice saved it applies it and asks nothing. Without
 * one it holds the paint (`data-theme-wait`, styles.css) until the site's default arrives, or for
 * `waitMs` at most, so the page never turns from day to night in front of the reader. The default is
 * put on <html data-default-theme>, never into storage, where it would pass for a choice.
 */
export function bootTheme(win: Window, cfg: ThemeBoot): void {
  const doc = win.document;
  const root = doc.documentElement;
  root.classList.remove('no-js');
  const night = () => {
    root.dataset.theme = 'night';
    doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', cfg.ink.night);
  };
  let chosen: string | null = null;
  try {
    chosen = win.localStorage.getItem(cfg.key);
  } catch {
    // storage blocked: the same as no choice
  }
  if (chosen === 'night' || chosen === 'dusk') night();
  if (chosen === 'dusk') root.dataset.mood = 'dusk';
  if (chosen === 'night' || chosen === 'dusk' || chosen === 'day') return;

  root.setAttribute('data-theme-wait', '');
  (win as Window & { siteTheme?: Promise<void> }).siteTheme = new Promise<void>((done) => {
    let over = false;
    const finish = (answer: unknown) => {
      if (over) return;
      over = true;
      win.clearTimeout(timer);
      if (answer === 'night') {
        root.dataset.defaultTheme = 'night';
        night();
      }
      root.removeAttribute('data-theme-wait');
      done();
    };
    const timer = win.setTimeout(() => finish(null), cfg.waitMs);
    try {
      win
        .fetch(cfg.url)
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (body: { theme?: unknown } | null) => finish(body?.theme),
          () => finish(null),
        );
    } catch {
      finish(null);
    }
  });
}
