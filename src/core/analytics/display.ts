/**
 * How the lab's analytics page words its numbers (lab redesign task 8): durations in human
 * units, whole percents, short dates. A figure that was not recorded reads "–", never 0 or NaN.
 */
import type { Split } from './vitals';

export const NOT_RECORDED = '–';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const known = (n: number | null): n is number => n !== null && Number.isFinite(n);

/** `38 s`, `1 m 20 s`, `1 h 5 m`; `< 1 s` under a second. */
export function duration(ms: number | null): string {
  if (!known(ms) || ms < 0) return NOT_RECORDED;
  if (ms < 1000) return '< 1 s';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  if (s < 3600) return s % 60 === 0 ? `${s / 60} m` : `${Math.floor(s / 60)} m ${s % 60} s`;
  const m = Math.round(s / 60);
  return m % 60 === 0 ? `${m / 60} h` : `${Math.floor(m / 60)} h ${m % 60} m`;
}

/** A fraction as a whole percent: `22%`. */
export const percent = (frac: number | null): string =>
  known(frac) ? `${Math.round(frac * 100)}%` : NOT_RECORDED;

/** A change as a signed whole percent: `+14%`, `−5%`, `0%`. */
export function signedPercent(frac: number): string {
  const n = Math.round(frac * 100);
  if (n === 0) return '0%';
  return n > 0 ? `+${n}%` : `−${-n}%`;
}

/** `2026-12-19` → `19 Dec` (or `19 Dec 2026`). By hand, so it never depends on the ICU build. */
export function dayMonth(key: string, withYear = false): string {
  const [y, m, d] = key.split('-').map(Number);
  const label = `${d} ${MONTHS[(m ?? 1) - 1]}`;
  return withYear ? `${label} ${y}` : label;
}

/** Each band's share of the readings; all null when there are none. */
export function splitShares(split: Split): [number | null, number | null, number | null] {
  const total = split[0] + split[1] + split[2];
  if (total <= 0) return [null, null, null];
  return [split[0] / total, split[1] / total, split[2] / total];
}

const REGIONS: Record<string, string> = {
  AF: 'Africa',
  AN: 'Antarctica',
  AS: 'Asia',
  EU: 'Europe',
  NA: 'North America',
  OC: 'Oceania',
  SA: 'South America',
};

/** A continent code (`AS`) as its name; `??` and anything unknown read "Unknown". */
export const regionName = (code: string): string => REGIONS[code] ?? 'Unknown';

let countries: Intl.DisplayNames | null | undefined;

/** An ISO country code as its English name, or the code itself if the runtime has no names. */
export function countryName(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return 'Unknown';
  if (countries === undefined) {
    try {
      countries = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'code' });
    } catch {
      countries = null;
    }
  }
  return countries?.of(code) ?? code;
}

/**
 * Each band as a whole percent, summing to exactly 100 (largest remainder: floor each, then give
 * the leftover points to the largest fractions, earlier bands first on ties); null with no readings.
 */
export function splitPercents(split: Split): [number, number, number] | null {
  const shares = splitShares(split);
  if (shares[0] === null) return null;
  const raw = shares.map((s) => (s ?? 0) * 100);
  const out = raw.map(Math.floor) as [number, number, number];
  let left = 100 - out.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, rem: r - Math.floor(r) }))
    .sort((a, b) => b.rem - a.rem || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    out[i as 0 | 1 | 2] += 1;
    left -= 1;
  }
  return out;
}
