/**
 * Made-up but plausible analytics (ADR-079) for looking at the lab dashboard before real visits
 * exist: `/lab/analytics?sample=1` in `astro dev` only, labelled as sample data on the page.
 * Deterministic (a seeded generator), so a screenshot today matches one tomorrow. It goes
 * through `summarize`, so every figure obeys the same rules as real ones.
 */
import { ACT_KINDS, type StoredEvent } from './events';
import { sampleCity } from './sampleCity';
import { emptySummary, summarize, type Summary } from './summary';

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

/** One summary per day of the last `days`, oldest first, as stored weeks would add up. */
export function sampleSummary(now: number, projects: string[], days = 30): Summary {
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
  if (events.length === 0) return emptySummary();
  return summarize(events, {
    emails: 4,
    emailDays: { [new Date(now - 3 * DAY).toISOString().slice(0, 10)]: 4 },
    dropped: 0,
    returningVisitors: new Set(),
  });
}
