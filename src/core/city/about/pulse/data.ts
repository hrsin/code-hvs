// Activity rows → the days of the 12 calendar months that end with the latest one, and a month's numbers.
import { HOURS, rows, type Category } from './content';

const DAY = 86400000;
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const say = (t: number, o: Intl.DateTimeFormatOptions) =>
  new Date(t).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });

export interface Day {
  t: number;
  month: number; // 0 … 11, oldest first
  weekday: number; // 0 = Sunday
  week: number; // column, counted from the first week of its half year
}

const end = utc(rows.at(-1)!.date);
const last = new Date(end);
const monthStart = (k: number) => Date.UTC(last.getUTCFullYear(), last.getUTCMonth() - 11 + k, 1);
const sunday = (t: number) => t - new Date(t).getUTCDay() * DAY;

export const MONTHS = Array.from({ length: 12 }, (_, k) => ({
  short: say(monthStart(k), { month: 'short' }),
  long: say(monthStart(k), { month: 'long', year: 'numeric' }),
}));

/** The year as one block of weeks, or as two half years one above the other. */
export function layDays(blocks: 1 | 2): Day[] {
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
}

const byDate = new Map(rows.map((r) => [utc(r.date), r]));
export function valueOf(t: number, c: Category): number {
  const row = byDate.get(t);
  if (!row) return 0;
  return c.id === 'all'
    ? HOURS.reduce((sum, h) => sum + (Number(row[h.id]) || 0), 0)
    : Number(row[c.id]) || 0;
}

/** Each day's strength, 0 … 1, against a busy day of the same category. */
export function strengths(days: Day[], c: Category): number[] {
  const values = days.map((d) => valueOf(d.t, c));
  const some = values.filter((v) => v > 0).sort((a, b) => a - b);
  const busy = some[Math.floor(some.length * 0.95)] ?? 1;
  // contributions come in bursts: a square root keeps the quiet days visible beside them, in the same order
  const power = c.unit === 'h' ? 1 : 0.5;
  return values.map((v) => Math.min(1, (v / busy) ** power));
}

export function amount(v: number, c: Category): string {
  if (c.unit === 'h') return `${(Math.round(v * 10) / 10).toLocaleString('en-GB')} h`;
  return `${v.toLocaleString('en-GB')} ${v === 1 ? 'contribution' : 'contributions'}`;
}
export const dayText = (t: number, c: Category) =>
  `${say(t, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}: ${amount(valueOf(t, c), c)}`;

export function monthNumbers(days: Day[], month: number, c: Category) {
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
        ? HOURS.map((h) => ({ name: h.name, v: total(h) }))
            .filter((s) => s.v > 0)
            .sort((a, b) => b.v - a.v)
        : [],
  };
}
