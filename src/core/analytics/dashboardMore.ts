/**
 * The dashboard's conversion, source, engagement, scroll and error figures (ADR-079), from the
 * same merged summary as the rest. Week-based like pages and countries. A figure that cannot be
 * worked out (no visits, no readings) is null, never 0.
 */
import { CHANNELS } from './channels';
import { isPublicPath } from './events';
import { SCROLL_MARKS, type Summary } from './summary';

type Ranked = [key: string, count: number][];

export interface Conversions {
  /** Contact form messages sent (the server's count). */
  messages: number;
  resume: number;
  email: number;
  linkedin: number;
  github: number;
  demo: number;
  repo: number;
  out: number;
  /** Messages, resume opens and email clicks: the signals that someone wants to get in touch. */
  contacts: number;
  /** `contacts` per visit; null without visits. */
  rate: number | null;
}

export interface MoreFigures {
  conversions: Conversions;
  sources: { channels: Ranked; campaigns: Ranked; visits: number };
  landings: Ranked;
  engagement: {
    /** Page views on screen 10 s or more, of those that reported leaving. */
    rate: number | null;
    pagesPerVisit: number | null;
  };
  /** Pages with scroll readings, most read first; `reached` is the share past each mark. */
  scroll: { path: string; readings: number; reached: number[] }[];
  errors: { notFound: Ranked; js: Ranked; total: number };
}

const byName = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const share = (n: number, of: number): number | null => (of > 0 ? n / of : null);

function rank(counts: Record<string, number>, max = 10): Ranked {
  return Object.entries(counts)
    .filter(([, n]) => n > 0)
    .sort(([a, x], [b, y]) => y - x || byName(a, b))
    .slice(0, max);
}

function errorsOf(s: Summary, kind: string): Ranked {
  const out: Record<string, number> = {};
  for (const [key, n] of Object.entries(s.errors)) {
    const [k, path = ''] = key.split('|');
    if (k === kind && isPublicPath(path)) out[path] = (out[path] ?? 0) + n;
  }
  return rank(out);
}

export function moreFigures(s: Summary, messages: number): MoreFigures {
  const a = (k: string) => s.acts[k] ?? 0;
  const contacts = messages + a('resume') + a('email');
  const notFound = errorsOf(s, 'notfound');
  const js = errorsOf(s, 'js');
  const channelVisits = Object.values(s.channels).reduce((n, x) => n + x, 0);
  return {
    conversions: {
      messages,
      resume: a('resume'),
      email: a('email'),
      linkedin: a('linkedin'),
      github: a('github'),
      demo: a('demo'),
      repo: a('repo'),
      out: a('out'),
      contacts,
      rate: share(contacts, s.visits),
    },
    sources: {
      // Known channels only, so an old or forged key never reaches the page.
      channels: rank(
        Object.fromEntries(CHANNELS.map((c) => [c, s.channels[c] ?? 0])),
        CHANNELS.length,
      ),
      campaigns: rank(s.campaigns, 6),
      visits: channelVisits,
    },
    landings: rank(
      Object.fromEntries(Object.entries(s.landings).filter(([p]) => isPublicPath(p))),
      6,
    ),
    engagement: {
      rate: share(s.engaged, s.leaves),
      pagesPerVisit: s.visits > 0 ? s.views / s.visits : null,
    },
    scroll: Object.entries(s.scroll)
      .filter(([path, row]) => isPublicPath(path) && (row[0] ?? 0) > 0)
      .sort(([a, x], [b, y]) => (y[0] ?? 0) - (x[0] ?? 0) || byName(a, b))
      .slice(0, 8)
      .map(([path, row]) => ({
        path,
        readings: row[0]!,
        reached: SCROLL_MARKS.map((_, i) => (row[i + 1] ?? 0) / row[0]!),
      })),
    errors: {
      notFound,
      js,
      total: [...notFound, ...js].reduce((n, [, x]) => n + x, 0),
    },
  };
}
