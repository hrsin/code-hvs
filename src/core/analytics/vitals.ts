/**
 * Core Web Vitals buckets (Google's thresholds). A split counts samples as
 * [good, needs work, poor]; it adds across events, pages and periods.
 */
export type Vital = 'lcp' | 'inp' | 'cls';
export const VITAL_LIMITS: Record<Vital, readonly [good: number, poor: number]> = {
  lcp: [2500, 4000],
  inp: [200, 500],
  cls: [0.1, 0.25],
};
export type Split = [good: number, needsWork: number, poor: number];

export function vitalBucket(v: Vital, value: number): 0 | 1 | 2 {
  const [good, poor] = VITAL_LIMITS[v];
  if (value <= good) return 0;
  return value > poor ? 2 : 1;
}

export function addSplit(a: Split | undefined, b: Split | undefined): Split {
  return [
    (a?.[0] ?? 0) + (b?.[0] ?? 0),
    (a?.[1] ?? 0) + (b?.[1] ?? 0),
    (a?.[2] ?? 0) + (b?.[2] ?? 0),
  ];
}
