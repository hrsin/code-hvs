/**
 * The analytics page's query string and range wording. `range`, `pages` and `view` travel
 * together, so switching one keeps the others; each default is left out of the address.
 */
import type { Dashboard, Range } from '@core/analytics/dashboard';

export type PageOrder = 'most' | 'least';
/** The dashboard's two sides (ADR-079): who visits and what they do, or how the site holds up. */
export type View = 'audience' | 'health';

/** Only `least` is a choice; anything else is the default order. */
export const parseOrder = (asked: string | null): PageOrder =>
  asked === 'least' ? 'least' : 'most';

/** Only `health` is a choice; the audience side is the default and leaves `view` out. */
export const parseView = (asked: string | null): View =>
  asked === 'health' ? 'health' : 'audience';

export const pageQuery = (range: Range, order: PageOrder, view: View = 'audience'): string =>
  `?range=${range}${order === 'least' ? '&pages=least' : ''}${view === 'health' ? '&view=health' : ''}`;

/** True when the chart's points are days (`YYYY-MM-DD`), not weeks or months. */
export const isDaily = (series: Dashboard['series']): boolean =>
  series.length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(series[0]!.key);

/**
 * The first day the headline totals (views, visits, emails) cover, when they are week-based and
 * reach back before the window; else null. buildDashboard counts the window's exact days only
 * when daily totals cover it, and never under "all".
 */
export function totalsSince(d: Dashboard, range: Range): string | null {
  const weekBased = range === 'all' || !isDaily(d.series);
  return weekBased ? d.totalsFrom : null;
}
