// Day or night, as the page and the server both need to know it. The switch itself is src/ui/city/ui/theme.ts.

/** What the page wears. */
export type SiteTheme = 'day' | 'night';
/** The light in the city, which a visitor can choose and the site's default can be. Dusk wears the night's colours. */
export type CityMood = SiteTheme | 'dusk';

/** The site's default when the owner has saved none, or it cannot be read (ADR-134). */
export const DEFAULT_MOOD: CityMood = 'dusk';

/** Where the visitor's choice is kept. Nothing kept means the site's default (ADR-096). */
export const THEME_KEY = 'neon-deck:theme';

/** The browser's own bars take the page's ground colour (--ink in styles.css). */
export const THEME_INK = { day: '#eef2f5', night: '#05040a' };

/** Where a visitor with no choice asks for the site's default. */
export const THEME_URL = '/api/theme';

/** How long such a visitor's first paint may wait for the answer before it is dusk. */
export const THEME_WAIT_MS = 800;

export const parseMood = (value: unknown): CityMood | null =>
  value === 'day' || value === 'dusk' || value === 'night' ? value : null;

/** The visitor's own choice always wins; then the site's default; then dusk. */
export const resolveMood = (chosen: unknown, fallback: unknown): CityMood =>
  parseMood(chosen) ?? parseMood(fallback) ?? DEFAULT_MOOD;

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
 * `waitMs` at most, so the page never turns from one to the other in front of the reader. The HTML
 * itself is dusk (`DEFAULT_MOOD`), so no answer means dusk; anything else is put on over it. The
 * default goes on <html data-default-theme>, never into storage, where it would pass for a choice.
 */
export function bootTheme(win: Window, cfg: ThemeBoot): void {
  const doc = win.document;
  const root = doc.documentElement;
  root.classList.remove('no-js');
  const wear = (mood: unknown): boolean => {
    if (mood !== 'day' && mood !== 'dusk' && mood !== 'night') return false;
    const theme = mood === 'day' ? 'day' : 'night';
    root.dataset.theme = theme;
    root.dataset.mood = mood;
    doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', cfg.ink[theme]);
    return true;
  };
  let chosen: string | null = null;
  try {
    chosen = win.localStorage.getItem(cfg.key);
  } catch {
    // storage blocked: the same as no choice
  }
  if (wear(chosen)) return;

  root.setAttribute('data-theme-wait', '');
  (win as Window & { siteTheme?: Promise<void> }).siteTheme = new Promise<void>((done) => {
    let over = false;
    const finish = (answer: unknown) => {
      if (over) return;
      over = true;
      win.clearTimeout(timer);
      if (wear(answer)) root.dataset.defaultTheme = answer as string;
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
