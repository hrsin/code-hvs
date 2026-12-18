/**
 * The activity chart's data as a function of its rows (ADR-077): the build-time GitHub column from
 * activity.json, merged with recorded hours when the site has them. A kind shows only once it has
 * a value; "All hours" needs two hour kinds.
 */
import type { HoursPayload } from '@core/hours/payload';
import { RESERVED_IDS } from '@core/hours/types';

export interface Category {
  id: string;
  name: string;
  /** Unit of the numbers: hours, or GitHub contributions. */
  unit: 'h' | 'contributions';
}

export type Row = { date: string } & Record<string, number | string | undefined>;

export interface Day {
  t: number;
  month: number; // 0 … 11, oldest first
  weekday: number; // 0 = Sunday
  week: number; // column, counted from the first week of its half year
}

const KNOWN: Category[] = [
  { id: 'github', name: 'GitHub', unit: 'contributions' },
  { id: 'coding', name: 'Coding', unit: 'h' },
  { id: 'gaming', name: 'Gaming', unit: 'h' },
  { id: 'youtube', name: 'YouTube', unit: 'h' },
  { id: 'socials', name: 'Socials', unit: 'h' },
  { id: 'relaxing', name: 'Relaxing', unit: 'h' },
];
/** Columns that recorded hours may never write. */
const OWN = new Set(RESERVED_IDS);

const DAY = 86400000;
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const say = (t: number, o: Intl.DateTimeFormatOptions) =>
  new Date(t).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });

export interface MonthNumbers {
  total: number;
  active: number;
  days: number;
  soFar: boolean;
  busiest: string | null;
  split: { name: string; v: number }[];
}

export interface Activity {
  categories: Category[];
  /** The kinds whose hours add up in "All hours". */
  hours: Category[];
  rows: Row[];
  from: string;
  to: string;
  months: { short: string; long: string }[];
  layDays(blocks: 1 | 2): Day[];
  valueOf(t: number, c: Category): number;
  strengths(days: Day[], c: Category): number[];
  amount(v: number, c: Category): string;
  dayText(t: number, c: Category): string;
  monthNumbers(days: Day[], month: number, c: Category): MonthNumbers;
}

function merge(base: Row[], extra?: HoursPayload): { rows: Row[]; kinds: Category[] } {
  const byDate = new Map(base.map((r) => [r.date, { ...r }]));
  for (const d of extra?.days ?? []) {
    const row = byDate.get(d.date) ?? { date: d.date };
    for (const [k, v] of Object.entries(d)) if (!OWN.has(k)) row[k] = v;
    byDate.set(d.date, row);
  }
  const added = (extra?.kinds ?? [])
    .filter((k) => !OWN.has(k.id) && !KNOWN.some((c) => c.id === k.id))
    .map((k): Category => ({ id: k.id, name: k.name, unit: 'h' }));
  return {
    rows: [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1)),
    kinds: [...KNOWN, ...added],
  };
}

export function buildActivity(base: Row[], extra?: HoursPayload): Activity {
  const { rows, kinds } = merge(base, extra);
  const present = kinds.filter((c) => rows.some((r) => Number(r[c.id]) > 0));
  const hours = present.filter((c) => c.unit === 'h');
  const categories: Category[] = [
    ...(hours.length > 1 ? [{ id: 'all', name: 'All hours', unit: 'h' } as const] : []),
    ...present,
  ];

  const end = utc(rows.at(-1)!.date);
  const last = new Date(end);
  const monthStart = (k: number) => Date.UTC(last.getUTCFullYear(), last.getUTCMonth() - 11 + k, 1);
  const sunday = (t: number) => t - new Date(t).getUTCDay() * DAY;
  const byTime = new Map(rows.map((r) => [utc(r.date), r]));

  const valueOf = (t: number, c: Category): number => {
    const row = byTime.get(t);
    if (!row) return 0;
    return c.id === 'all'
      ? hours.reduce((sum, h) => sum + (Number(row[h.id]) || 0), 0)
      : Number(row[c.id]) || 0;
  };
  const amount = (v: number, c: Category): string =>
    c.unit === 'h'
      ? `${(Math.round(v * 10) / 10).toLocaleString('en-GB')} h`
      : `${v.toLocaleString('en-GB')} ${v === 1 ? 'contribution' : 'contributions'}`;

  return {
    categories,
    hours,
    rows,
    from: rows[0]!.date,
    to: rows.at(-1)!.date,
    months: Array.from({ length: 12 }, (_, k) => ({
      short: say(monthStart(k), { month: 'short' }),
      long: say(monthStart(k), { month: 'long', year: 'numeric' }),
    })),
    layDays(blocks) {
      const days: Day[] = [];
      for (let k = 0; k < 12; k++) {
        const origin = sunday(monthStart(blocks === 2 && k > 5 ? 6 : 0));
        for (let t = monthStart(k); t < monthStart(k + 1) && t <= end; t += DAY) {
          days.push({
            t,
            month: k,
            weekday: new Date(t).getUTCDay(),
            week: Math.floor((t - origin) / DAY / 7),
          });
        }
      }
      return days;
    },
    valueOf,
    strengths(days, c) {
      const values = days.map((d) => valueOf(d.t, c));
      const some = values.filter((v) => v > 0).sort((a, b) => a - b);
      const busy = some[Math.floor(some.length * 0.95)] ?? 1;
      // contributions come in bursts: a square root keeps the quiet days visible beside them, in the same order
      const power = c.unit === 'h' ? 1 : 0.5;
      return values.map((v) => Math.min(1, (v / busy) ** power));
    },
    amount,
    dayText: (t, c) =>
      `${say(t, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}: ${amount(valueOf(t, c), c)}`,
    monthNumbers(days, month, c) {
      const own = days.filter((d) => d.month === month);
      const total = (of: Category) => own.reduce((sum, d) => sum + valueOf(d.t, of), 0);
      const busiest = own.reduce((a, b) => (valueOf(b.t, c) > valueOf(a.t, c) ? b : a));
      const top = valueOf(busiest.t, c);
      return {
        total: total(c),
        active: own.filter((d) => valueOf(d.t, c) > 0).length,
        days: own.length,
        soFar: month === 11 && new Date(end + DAY).getUTCMonth() === last.getUTCMonth(),
        busiest:
          top > 0
            ? `${say(busiest.t, { weekday: 'short', day: 'numeric', month: 'short' })}, ${amount(top, c)}`
            : null,
        split:
          c.id === 'all'
            ? hours
                .map((h) => ({ name: h.name, v: total(h) }))
                .filter((s) => s.v > 0)
                .sort((a, b) => b.v - a.v)
            : [],
      };
    },
  };
}
