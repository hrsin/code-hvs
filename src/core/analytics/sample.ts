/**
 * Made-up but plausible analytics (ADR-079) for looking at the lab dashboard before real visits
 * exist: `/lab/analytics?sample=1` in `astro dev` only, labelled as sample data on the page.
 * Deterministic (a seeded generator), so a screenshot today matches one tomorrow. It goes
 * through `summarize`, so every figure obeys the same rules as real ones.
 */
import { ACT_KINDS, type StoredEvent } from './events';
import { weekStart } from './periods';
import { sampleCity } from './sampleCity';
import { summarize, type Summary } from './summary';

const DAY = 86_400_000;

/** Mulberry32: a tiny seeded generator, good enough for fake traffic. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const pick = <T>(r: () => number, items: readonly [T, number][]): T => {
  const total = items.reduce((n, [, w]) => n + w, 0);
  let x = r() * total;
  for (const [v, w] of items) if ((x -= w) <= 0) return v;
  return items[items.length - 1]![0];
};

/** The visits of the last `days`, oldest first. */
function sampleEvents(now: number, projects: string[], days: number): StoredEvent[] {
  const r = seeded(2026);
  const events: StoredEvent[] = [];
  const pages: [string, number][] = [
    ['/', 10],
    ['/about', 4],
    ['/projects', 5],
    ['/contact', 2],
    ['/experience', 2],
    ...projects.map((p, i): [string, number] => [`/projects/${p}`, 4 - Math.min(i, 3)]),
  ];
  let n = 0;
  for (let d = days - 1; d >= 0; d--) {
    const visits = 3 + Math.round(r() * 6 + (days - d) / 6);
    for (let v = 0; v < visits; v++) {
      const at = now - d * DAY - Math.round(r() * DAY * 0.9);
      const device = pick(r, [
        ['desktop', 55],
        ['phone', 38],
        ['tablet', 7],
      ] as const);
      const screen = pick(r, [
        ['laptop', 60],
        ['large', 34],
        [null, 6],
      ] as const);
      const country = pick(r, [
        ['IN', 40],
        ['US', 18],
        ['DE', 14],
        ['GB', 9],
        ['NL', 6],
        ['SG', 5],
      ] as const);
      const continent = { IN: 'AS', SG: 'AS', US: 'NA' }[country as string] ?? 'EU';
      const base = { at, country, continent, device };
      const src = pick(r, [
        ['linkedin.com', 30],
        ['', 26],
        ['github.com', 14],
        ['google.com', 12],
        ['resume', 10],
        ['news.ycombinator.com', 3],
      ] as const);
      const length = 1 + Math.floor(r() * 4);
      for (let p = 0; p < length; p++) {
        const view = `s${++n}`;
        const path = p === 0 && r() < 0.5 ? '/' : pick(r, pages);
        events.push({
          ...base,
          t: 'view',
          view,
          path,
          w: device === 'phone' ? 390 : 1440,
          h: 860,
          ...(p === 0 ? { first: true as const } : {}),
          ...(device === 'desktop' && screen ? { screenClass: screen } : {}),
          ...(p === 0 && src === 'resume' ? { utm: { source: 'resume' } } : {}),
          ...(p === 0 && src && src !== 'resume' ? { refHost: src } : {}),
        } as StoredEvent);
        const ms = Math.round(2_000 + r() * 70_000);
        events.push({
          ...base,
          t: 'leave',
          view,
          ms,
          scroll: Math.min(1, 0.2 + r() * 0.95),
          inp: Math.round(40 + r() * (r() < 0.1 ? 600 : 180)),
          cls: Math.round(r() * (r() < 0.1 ? 0.3 : 0.08) * 1000) / 1000,
        });
        events.push({ ...base, t: 'speed', view, ttfb: 120, lcp: Math.round(900 + r() * 2600) });
        if (r() < 0.07)
          events.push({
            ...base,
            t: 'act',
            view,
            kind: pick(
              r,
              ACT_KINDS.map((k) => [k, 1]),
            ),
          });
        if (path === '/' && r() < 0.03) events.push({ ...base, t: 'error', view, kind: 'js' });
      }
      if (r() < 0.03) {
        const view = `s${++n}`;
        events.push({ ...base, t: 'view', view, path: '/old-project-link', w: 1440, h: 860 });
        events.push({ ...base, t: 'error', view, kind: 'notfound' });
      }
    }
  }
  events.push(...sampleCity(events, seeded(120)));
  return events;
}

/** How far back the made-up record goes: the six-month graph then starts with a gap. */
export const SAMPLE_DAYS = 130;
/** Weeks older than this have no visits by device, as if saved before those were counted. */
const SAMPLE_DEVICE_DAYS = 60;

/** The record as the store would hold it: this week, and every finished week before it. */
export function sampleRecord(
  now: number,
  projects: string[],
): { current: Summary; weeks: { weekStart: number; summary: Summary }[] } {
  const byWeek = new Map<number, StoredEvent[]>();
  for (const e of sampleEvents(now, projects, SAMPLE_DAYS)) {
    const start = weekStart(e.at);
    byWeek.set(start, [...(byWeek.get(start) ?? []), e]);
  }
  const summaryOf = (events: StoredEvent[], emails: number, day: string) =>
    summarize(events, {
      emails,
      emailDays: emails ? { [day]: emails } : {},
      dropped: 0,
      returningVisitors: new Set(),
    });
  const thisWeek = weekStart(now);
  const weeks = [...byWeek]
    .filter(([start]) => start < thisWeek)
    .sort(([a], [b]) => a - b)
    .map(([start, events]) => {
      const summary = summaryOf(events, 1, new Date(start + DAY).toISOString().slice(0, 10));
      if (start < now - SAMPLE_DEVICE_DAYS * DAY) summary.visitDevices = {};
      return { weekStart: start, summary };
    });
  return { current: summaryOf(byWeek.get(thisWeek) ?? [], 0, ''), weeks };
}
