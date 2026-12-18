/** What a lab profile card shows (ADR-076): latest values, change over a week, a 90-day line. */
import { dayOf, type Profile, type Snapshot } from './types';

export const SERIES_DAYS = 90;
export const CHANGE_DAYS = 7;
const DAY_MS = 864e5;

export interface CardRow {
  metric: string;
  value: number | null;
  /** Against the latest snapshot at least 7 days older; null when either is missing. */
  change: number | null;
  /** One entry per day, oldest first, ending today; null where there was no snapshot. */
  series: (number | null)[];
}

export interface Card {
  profile: Profile;
  rows: CardRow[];
  lastDay: string | null;
}

const at = (s: Snapshot | undefined, m: string): number | null => {
  const v = s?.values[m];
  return typeof v === 'number' ? v : null;
};

export function profileCards(
  profiles: Profile[],
  snapshots: Map<number, Snapshot[]>,
  now: number,
): Card[] {
  const days = Array.from({ length: SERIES_DAYS }, (_, i) =>
    dayOf(now - (SERIES_DAYS - 1 - i) * DAY_MS),
  );
  return profiles.map((profile) => {
    const snaps = snapshots.get(profile.id) ?? [];
    const latest = snaps.at(-1);
    const weekBefore = latest
      ? dayOf(Date.parse(`${latest.day}T00:00:00Z`) - CHANGE_DAYS * DAY_MS)
      : '';
    const older = [...snaps].reverse().find((s) => s.day <= weekBefore);
    const byDay = new Map(snaps.map((s) => [s.day, s]));
    const rows = profile.metrics.map((metric) => {
      const value = at(latest, metric);
      const before = at(older, metric);
      return {
        metric,
        value,
        change: value !== null && before !== null ? value - before : null,
        series: days.map((d) => at(byDay.get(d), metric)),
      };
    });
    return { profile, rows, lastDay: latest?.day ?? null };
  });
}
