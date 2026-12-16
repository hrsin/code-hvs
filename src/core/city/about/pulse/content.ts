// The kinds of activity. One shows only once the data has a value for it.
import activity from '@content/site/activity.json';

export interface Category {
  id: string;
  name: string;
  /** Unit of the numbers in activity.json: hours, or GitHub contributions. */
  unit: 'h' | 'contributions';
}

const KNOWN: Category[] = [
  { id: 'github', name: 'GitHub', unit: 'contributions' },
  { id: 'coding', name: 'Coding', unit: 'h' },
  { id: 'gaming', name: 'Gaming', unit: 'h' },
  { id: 'youtube', name: 'YouTube', unit: 'h' },
  { id: 'socials', name: 'Socials', unit: 'h' },
  { id: 'relaxing', name: 'Relaxing', unit: 'h' },
];

export type Row = { date: string } & Record<string, number | string | undefined>;
export const rows: Row[] = activity.days;
const present = KNOWN.filter((c) => rows.some((r) => Number(r[c.id]) > 0));

/** The categories whose hours add up in "All hours" (GitHub counts contributions, not hours). */
export const HOURS = present.filter((c) => c.unit === 'h');

/** "All hours" needs at least two kinds to add up. */
export const CATEGORIES: Category[] = [
  ...(HOURS.length > 1 ? [{ id: 'all', name: 'All hours', unit: 'h' } as const] : []),
  ...present,
];
