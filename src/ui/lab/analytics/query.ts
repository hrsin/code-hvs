/**
 * The analytics page's query string: `range` and `pages` travel together, so switching one
 * keeps the other. Most visited is the default and leaves `pages` out.
 */
import type { Range } from '@core/analytics/dashboard';

export type PageOrder = 'most' | 'least';

/** Only `least` is a choice; anything else is the default order. */
export const parseOrder = (asked: string | null): PageOrder =>
  asked === 'least' ? 'least' : 'most';

export const pageQuery = (range: Range, order: PageOrder): string =>
  order === 'least' ? `?range=${range}&pages=least` : `?range=${range}`;
