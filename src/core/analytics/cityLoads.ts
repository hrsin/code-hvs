/**
 * City loads in a weekly or monthly summary (ADR-120): one histogram per device and measure, so
 * periods add up exactly and a median can still be read from the sum. No single load is kept.
 */
import { MAX_FPS, STAGES, type cityEvent, type Stage } from './cityEvent';
import type { z } from '@core/zod';

/**
 * Where the time buckets begin, in ms: 24 to each power of ten from 10 ms to about a minute, so
 * each is 10% wide, and a median is out by no more than that. Bucket 0 is everything under 10 ms, the last
 * everything from 61.9 s. Stored summaries hold these positions: NEVER change the edges.
 */
export const EDGES_MS: readonly number[] = Array.from({ length: 92 }, (_, i) =>
  Math.round(10 * 10 ** (i / 24)),
);

/** `fps` counts whole frames a second as they are. */
export const MEASURES = [...STAGES, 'total', 'fps'] as const;
export type Measure = Stage | 'total' | 'fps';
/** Bucket → loads; empty buckets are left out. */
export type Hist = Record<string, number>;
export interface DeviceLoads {
  loads: number;
  /** Visitors who left before the city appeared; not among `loads`. */
  left: number;
  hist: Partial<Record<Measure, Hist>>;
}
/** `since`: the first UTC day (`YYYY-MM-DD`) with a reading. Absent when there is none. */
export interface CityLoads {
  since?: string;
  devices?: Partial<Record<DeviceKey, DeviceLoads>>;
}
export const DEVICE_KEYS = ['phone', 'tablet', 'desktop'] as const;
export type DeviceKey = (typeof DEVICE_KEYS)[number];

export function timeBucket(ms: number): number {
  let i = 0;
  while (i < EDGES_MS.length && ms >= EDGES_MS[i]!) i++;
  return i;
}

const add = (h: Hist | undefined, key: number): Hist => ({ ...h, [key]: (h?.[key] ?? 0) + 1 });

/** Counts one event into `into`. */
export function addCityEvent(
  into: CityLoads,
  e: z.infer<typeof cityEvent> & { at: number },
  device: string,
): void {
  const key = DEVICE_KEYS.find((d) => d === device);
  if (!key) return;
  const day = new Date(e.at).toISOString().slice(0, 10);
  if (!into.since || day < into.since) into.since = day;
  const d = ((into.devices ??= {})[key] ??= { loads: 0, left: 0, hist: {} });
  if (e.left || e.total === undefined) {
    d.left += 1;
    return;
  }
  d.loads += 1;
  d.hist.total = add(d.hist.total, timeBucket(e.total));
  if (e.fps !== undefined) d.hist.fps = add(d.hist.fps, e.fps);
  for (const s of STAGES) {
    const v = e.stages?.[s];
    if (v !== undefined) d.hist[s] = add(d.hist[s], timeBucket(v));
  }
}

function mergeHist(a: Hist = {}, b: Hist = {}): Hist {
  const out = { ...a };
  for (const [k, n] of Object.entries(b)) out[k] = (out[k] ?? 0) + n;
  return out;
}

export function mergeCity(a: CityLoads, b: CityLoads): CityLoads {
  const out: CityLoads = {};
  const since = [a.since, b.since].filter((d) => d !== undefined).sort()[0];
  if (since) out.since = since;
  for (const key of DEVICE_KEYS) {
    const x = a.devices?.[key];
    const y = b.devices?.[key];
    if (!x && !y) continue;
    const hist: DeviceLoads['hist'] = {};
    for (const m of MEASURES)
      if (x?.hist[m] || y?.hist[m]) hist[m] = mergeHist(x?.hist[m], y?.hist[m]);
    (out.devices ??= {})[key] = {
      loads: (x?.loads ?? 0) + (y?.loads ?? 0),
      left: (x?.left ?? 0) + (y?.left ?? 0),
      hist,
    };
  }
  return out;
}

const isRec = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const count = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;

/** From a stored summary of any age: whatever is missing or malformed is left out. */
export function readCity(raw: unknown): CityLoads {
  const out: CityLoads = {};
  if (!isRec(raw)) return out;
  if (typeof raw.since === 'string' && /^\d{4}-\d\d-\d\d$/.test(raw.since)) out.since = raw.since;
  if (!isRec(raw.devices)) return out;
  for (const key of DEVICE_KEYS) {
    const d = raw.devices[key];
    if (!isRec(d)) continue;
    const hist: DeviceLoads['hist'] = {};
    for (const m of MEASURES) {
      const h = isRec(d.hist) ? d.hist[m] : undefined;
      if (!isRec(h)) continue;
      const max = m === 'fps' ? MAX_FPS : EDGES_MS.length;
      hist[m] = Object.fromEntries(
        Object.entries(h)
          .filter(([k, n]) => /^\d+$/.test(k) && Number(k) <= max && count(n) > 0)
          .map(([k, n]) => [k, count(n)]),
      );
    }
    (out.devices ??= {})[key] = { loads: count(d.loads), left: count(d.left), hist };
  }
  return out;
}
