/**
 * The site's default time of day (ADR-096): what /api/theme answers, and the lab form that saves it.
 * Framework-free. Anything that fails reads as night, the site's own default (ADR-112).
 */
import { scopeAllows, LAB_ROOT, type Scope } from '../lab/auth';
import { DEFAULT_THEME, parseTheme, type SiteTheme } from '../city/theme';
import type { SettingsStore } from './store';

/** Fresh at the edge for a minute, then served while it is fetched again: a change arrives in minutes. */
export const THEME_CACHE = 'public, max-age=0, s-maxage=60, stale-while-revalidate=120';

export interface ThemeAnswer {
  body: { theme: SiteTheme };
  cache: string;
}

/** Postgres "undefined table": `npm run db:setup` has not been run since this feature arrived. */
const noTable = (error: unknown) => (error as { code?: unknown } | null)?.code === '42P01';

export async function themeAnswer(store: SettingsStore | null): Promise<ThemeAnswer> {
  const fallback = { theme: DEFAULT_THEME };
  if (!store) return { body: fallback, cache: THEME_CACHE };
  try {
    return { body: { theme: (await store.theme()) ?? DEFAULT_THEME }, cache: THEME_CACHE };
  } catch (error) {
    if (noTable(error)) return { body: fallback, cache: THEME_CACHE };
    console.warn(`[settings] theme failed: ${(error as Error).name}`);
    // Not cached: a passing fault must not replace a saved day at the edge.
    return { body: fallback, cache: 'no-store' };
  }
}

/** The whole lab is the owner's; an invite for one page of it is not. */
export const isOwner = (scope: Scope): boolean => scopeAllows(scope, LAB_ROOT);

export const THEME_BACK = `${LAB_ROOT}/ui`;

export type ThemeResult = { status: 303; location: string } | { status: 400 } | { status: 403 };

export async function handleThemeForm(
  store: SettingsStore | null,
  scope: Scope,
  value: unknown,
): Promise<ThemeResult> {
  if (!isOwner(scope)) return { status: 403 };
  const theme = parseTheme(value);
  if (!theme) return { status: 400 };
  const back = (query: string) =>
    ({ status: 303, location: `${THEME_BACK}?theme=${query}#site-theme` }) as const;
  if (!store) return back('nodb');
  try {
    await store.setTheme(theme);
  } catch (error) {
    console.warn(`[settings] save failed: ${(error as Error).name}`);
    return back('failed');
  }
  return back('saved');
}

export function themeNotice(state: string | null): { tone: 'ok' | 'error'; text: string } | null {
  if (state === 'saved')
    return { tone: 'ok', text: 'Saved. Visitors get it within a few minutes.' };
  if (state === 'nodb')
    return { tone: 'error', text: 'Not saved: there is no database. See docs/DEPLOY.md.' };
  if (state === 'failed')
    return {
      tone: 'error',
      text: 'Not saved: the database refused. If this is new, run npm run db:setup.',
    };
  return null;
}
