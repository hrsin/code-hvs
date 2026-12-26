/**
 * What the lab shows of the city's loading (ADR-120): medians per stage, phones beside computers.
 * Below `MIN_LOADS` readings a median says little, so it is null, never 0.
 */
import type { Row } from './csv';
import { STAGES, type Stage } from './cityEvent';
import { NOT_RECORDED } from './display';
import { DEVICE_KEYS, EDGES_MS, type CityLoads, type DeviceKey, type Hist } from './cityLoads';

export const MIN_LOADS = 5;
/** From here on only "longer than" is known. */
export const LONGEST_MS = EDGES_MS[EDGES_MS.length - 1]!;

export interface DeviceFigures {
  loads: number;
  left: number;
  /** Median ms until the city was on screen; null with too few loads. */
  total: number | null;
  fps: number | null;
  stages: Record<Stage, number | null>;
}
export interface CityFigures {
  /** The first day ever counted, whatever the range; null before the first load. */
  since: string | null;
  devices: Record<DeviceKey, DeviceFigures>;
  /** Stages with a phone or computer figure, the slowest of either first. */
  ranked: Stage[];
}

/** The bucket holding the middle reading, and how far into it that lies (0 to 1). */
function middle(h: Hist | undefined): { bucket: number; share: number } | null {
  const rows = Object.entries(h ?? {})
    .map(([k, n]) => [Number(k), n] as const)
    .sort(([a], [b]) => a - b);
  const n = rows.reduce((sum, [, c]) => sum + c, 0);
  if (n < MIN_LOADS) return null;
  let before = 0;
  for (const [bucket, c] of rows) {
    if (before + c >= n / 2) return { bucket, share: (n / 2 - before) / c };
    before += c;
  }
  return null;
}

/** Median ms of a time histogram, to within its bucket; `LONGEST_MS` stands for that or more. */
export function medianMs(h: Hist | undefined): number | null {
  const m = middle(h);
  if (!m) return null;
  if (m.bucket >= EDGES_MS.length) return LONGEST_MS;
  const from = m.bucket === 0 ? 0 : EDGES_MS[m.bucket - 1]!;
  return Math.round(from + (EDGES_MS[m.bucket]! - from) * m.share);
}

function figuresOf(all: CityLoads, key: DeviceKey): DeviceFigures {
  const d = all.devices?.[key];
  return {
    loads: d?.loads ?? 0,
    left: d?.left ?? 0,
    total: medianMs(d?.hist.total),
    fps: middle(d?.hist.fps)?.bucket ?? null,
    stages: Object.fromEntries(STAGES.map((s) => [s, medianMs(d?.hist[s])])) as Record<
      Stage,
      number | null
    >,
  };
}

/** `inRange` gives the figures; `ever` (everything stored) only the day counting began. */
export function cityFigures(inRange: CityLoads, ever: CityLoads): CityFigures {
  const devices = Object.fromEntries(DEVICE_KEYS.map((k) => [k, figuresOf(inRange, k)])) as Record<
    DeviceKey,
    DeviceFigures
  >;
  const slowest = (s: Stage) =>
    Math.max(devices.phone.stages[s] ?? -1, devices.desktop.stages[s] ?? -1);
  return {
    since: ever.since ?? null,
    devices,
    ranked: STAGES.filter((s) => slowest(s) >= 0).sort((a, b) => slowest(b) - slowest(a)),
  };
}

/** `340 ms`, `2.4 s`, `14 s`; `< 10 ms` and `> 1 min` at the ends of what is told apart. */
export function loadTime(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return NOT_RECORDED;
  if (ms < EDGES_MS[0]!) return `< ${EDGES_MS[0]} ms`;
  if (ms >= LONGEST_MS) return '> 1 min';
  if (ms < 995) return `${Math.round(ms)} ms`;
  return ms < 9950 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms / 1000)} s`;
}

/** The same figures for the CSV export; tablets too, which the card leaves out of its bars. */
export function cityRows(c: CityFigures): Row[] {
  const rows: Row[] = [['city_load', 'all', 'counted_from', c.since]];
  for (const key of DEVICE_KEYS) {
    const d = c.devices[key];
    rows.push(
      ['city_load', key, 'loads', d.loads],
      ['city_load', key, 'left_before_shown', d.left],
      ['city_load', key, 'median_total_ms', d.total],
      ['city_load', key, 'median_fps', d.fps],
      ...STAGES.map((s): Row => ['city_load', key, `median_${s}_ms`, d.stages[s]]),
    );
  }
  return rows;
}
