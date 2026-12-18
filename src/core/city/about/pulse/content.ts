// The kinds of activity in the build-time data (activity.json). One shows only once the data has a
// value for it. Live hours come through buildActivity (ADR-077).
import activity from '@content/site/activity.json';
import { buildActivity, type Category, type Row } from './activity';

export type { Category, Row };

/** The chart's data from activity.json alone. */
export const staticActivity = buildActivity(activity.days as Row[]);
export const rows: Row[] = staticActivity.rows;

/** The categories whose hours add up in "All hours" (GitHub counts contributions, not hours). */
export const HOURS = staticActivity.hours;

/** "All hours" needs at least two kinds to add up. */
export const CATEGORIES: Category[] = staticActivity.categories;
