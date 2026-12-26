/**
 * Reads a stored summary of any age. Weeks saved before v2 lack `days`, `pageTime`, `vitals`
 * and `noLcp`; before v3 (ADR-079) `acts`, `channels`, `campaigns`, `landings`, `engaged`,
 * `scroll` and `errors`; before ADR-114 `visitDevices`; before ADR-120 `city`. Every missing or
 * malformed field falls back to the empty value.
 */
import { readCity } from './cityLoads';
import type { Summary } from './summary';
import { addSplit, type Split, type Vital } from './vitals';

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

function mapOf<T>(v: unknown, item: (x: unknown) => T): Record<string, T> {
  const out: Record<string, T> = {};
  if (isRec(v)) for (const [k, x] of Object.entries(v)) out[k] = item(x);
  return out;
}
const counts = (v: unknown) => mapOf(v, num);
const split = (v: unknown): Split =>
  Array.isArray(v) ? addSplit([num(v[0]), num(v[1]), num(v[2])], undefined) : [0, 0, 0];

function vital(v: unknown): { regions: Record<string, Split>; pages: Record<string, Split> } {
  const r = isRec(v) ? v : {};
  return { regions: mapOf(r.regions, split), pages: mapOf(r.pages, split) };
}

export function readSummary(raw: unknown): Summary {
  const r: Rec = isRec(raw) ? raw : {};
  const vitals = isRec(r.vitals) ? r.vitals : {};
  return {
    views: num(r.views),
    visits: num(r.visits),
    returningVisits: num(r.returningVisits),
    timeMs: num(r.timeMs),
    leaves: num(r.leaves),
    pages: counts(r.pages),
    projects: counts(r.projects),
    countries: counts(r.countries),
    continents: counts(r.continents),
    devices: counts(r.devices),
    refs: counts(r.refs),
    emails: num(r.emails),
    speed: mapOf(r.speed, (x) =>
      Array.from({ length: 6 }, (_, i) => num(Array.isArray(x) ? x[i] : 0)),
    ),
    clicks: mapOf(r.clicks, counts),
    dropped: num(r.dropped),
    days: mapOf(r.days, (x) => {
      const d = isRec(x) ? x : {};
      return { views: num(d.views), visits: num(d.visits), emails: num(d.emails) };
    }),
    pageTime: mapOf(r.pageTime, (x): [number, number] =>
      Array.isArray(x) ? [num(x[0]), num(x[1])] : [0, 0],
    ),
    vitals: {
      lcp: vital(vitals.lcp),
      inp: vital(vitals.inp),
      cls: vital(vitals.cls),
    } satisfies Record<Vital, unknown>,
    noLcp: num(r.noLcp),
    acts: counts(r.acts),
    channels: counts(r.channels),
    campaigns: counts(r.campaigns),
    landings: counts(r.landings),
    engaged: num(r.engaged),
    scroll: mapOf(r.scroll, (x) =>
      Array.from({ length: 5 }, (_, i) => num(Array.isArray(x) ? x[i] : 0)),
    ),
    errors: counts(r.errors),
    visitDevices: mapOf(r.visitDevices, counts),
    city: readCity(r.city),
  };
}
