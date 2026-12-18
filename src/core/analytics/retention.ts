/** Coming back, by the week a visitor was first seen. Only visitors who accepted the notice have an id. */
export type Cohort = { weekStart: number; total: number; back: number };

export function retention(
  cohorts: Cohort[],
  opts: { fromMs: number; lastClosedWeek: number | null },
): { rate: number | null; weeks: (Cohort & { rate: number })[] } {
  // The newest closed week's visitors cannot have come back yet: last_seen moves only at rollup.
  const kept = cohorts
    .filter((c) => c.weekStart >= opts.fromMs && c.weekStart !== opts.lastClosedWeek)
    .sort((a, b) => a.weekStart - b.weekStart);
  const total = kept.reduce((n, c) => n + c.total, 0);
  const back = kept.reduce((n, c) => n + c.back, 0);
  return {
    rate: total === 0 ? null : back / total,
    weeks: kept.map((c) => ({ ...c, rate: c.total === 0 ? 0 : c.back / c.total })),
  };
}
