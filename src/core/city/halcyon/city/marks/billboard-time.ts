/** Where time lies on the thread of roles. Read from the periods the panes show, so that the two can never disagree. */
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** A role, in months since year 0: from the first day of its first month to the last of its last. */
export interface Stretch {
  from: number;
  to: number;
}

/** "Mar 2025 – Sep 2026", or "… – Present"; null where it cannot be read. */
export function stretchOf(period: string, now = new Date()): Stretch | null {
  const months = [...period.matchAll(/([a-z]{3})[a-z]*\.?\s+(\d{4})/gi)].map(
    (m) => +m[2]! * 12 + MONTHS.indexOf(m[1]!.toLowerCase()),
  );
  const [from] = months;
  const to = months[1] ?? now.getFullYear() * 12 + now.getMonth();
  return from === undefined || to < from ? null : { from, to: to + 1 };
}

/** The scale along the thread, where role `i` hangs at `i`. */
export interface Scale {
  stretches: readonly Stretch[];
  at(month: number): number;
  /** The January firsts and the other months that the roles cover. */
  ticks: readonly { at: number; year: number | null }[];
}

/**
 * The middle of each role's time lies under the middle of its pane, and time runs evenly from one to the next.
 * Null where the periods cannot be read or do not follow one another: then the thread carries no time.
 */
export function scaleOf(periods: readonly string[]): Scale | null {
  const stretches: Stretch[] = [];
  for (const p of periods) {
    const s = stretchOf(p);
    if (!s) return null;
    stretches.push(s);
  }
  const mid = stretches.map((s) => (s.from + s.to) / 2);
  if (!mid.length || mid.some((m, i) => i > 0 && m >= mid[i - 1]!)) return null;
  const at = (month: number): number => {
    if (mid.length < 2) return (mid[0]! - month) / 14;
    let i = 0;
    while (i < mid.length - 2 && month < mid[i + 1]!) i++;
    return i + (mid[i]! - month) / (mid[i]! - mid[i + 1]!);
  };
  const first = Math.min(...stretches.map((s) => s.from));
  const last = Math.max(...stretches.map((s) => s.to));
  const ticks = Array.from({ length: last - first + 1 }, (_, i) => {
    const m = first + i;
    return { at: at(m), year: m % 12 ? null : m / 12 };
  });
  return { stretches, at, ticks };
}
