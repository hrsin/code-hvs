/**
 * Loads the lab's analytics for one request (ADR-075, ADR-080): the page and its CSV export
 * share it, so both show exactly the same figures. Opening either first closes any finished
 * week or month (the same catch-up the daily job runs). Server only.
 */
import { buildDashboard, RANGES, type Dashboard, type Range } from '@core/analytics/dashboard';
import { weekStart } from '@core/analytics/periods';
import { runRollup } from '@core/analytics/rollup';
import { sampleSummary } from '@core/analytics/sample';
import { summarize } from '@core/analytics/summary';
import { publicPages } from '@core/content/publicPages';
import { getPublicProjects } from '@core/content/selectors';
import { analyticsStore } from './analyticsStore';
import { loadContent } from './content';

export type Loaded =
  | { state: 'ready'; dashboard: Dashboard; sample: boolean }
  | { state: 'off' }
  | { state: 'failed' };

export const parseRange = (asked: string | null): Range =>
  RANGES.includes(asked as Range) ? (asked as Range) : '30d';

/** `astro dev` only: made-up visits for `?sample=1` (ADR-079). */
export const wantsSample = (url: URL): boolean =>
  import.meta.env.DEV && url.searchParams.get('sample') === '1';

async function publicSlugs(): Promise<string[]> {
  const content = await loadContent();
  return getPublicProjects(content.projects).map((p) => p.slug);
}

export async function loadDashboard(range: Range, sample: boolean): Promise<Loaded> {
  const now = Date.now();
  if (sample) {
    const slugs = await publicSlugs();
    const dashboard = buildDashboard({
      now,
      range,
      current: sampleSummary(now, slugs, range === '7d' ? 7 : 30),
      weeks: [],
      months: [],
      cohorts: [],
      lastClosedWeek: null,
      pages: publicPages(slugs),
    });
    return { state: 'ready', dashboard, sample: true };
  }
  const store = analyticsStore();
  if (!store) return { state: 'off' };
  try {
    await runRollup(store, now);
    const from = weekStart(now);
    const events = await store.rawEvents(from, now + 1);
    const ids = events.flatMap((e) => (e.t === 'view' && e.visitor ? [e.visitor] : []));
    const current = summarize(events, {
      emails: await store.emails(from, now + 1),
      emailDays: await store.emailDays(from, now + 1),
      dropped: await store.dropped(from, now + 1),
      returningVisitors: await store.returningVisitors(from, ids),
    });
    const [weeks, months, cohorts, lastClosedWeek, slugs] = await Promise.all([
      store.weeks(),
      store.months(),
      store.cohorts(),
      store.lastClosedWeek(),
      publicSlugs(),
    ]);
    const dashboard = buildDashboard({
      now,
      range,
      current,
      weeks,
      months,
      cohorts,
      lastClosedWeek,
      pages: publicPages(slugs),
    });
    return { state: 'ready', dashboard, sample: false };
  } catch (error) {
    console.warn(`[analytics] dashboard failed: ${(error as Error).name}`);
    return { state: 'failed' };
  }
}
