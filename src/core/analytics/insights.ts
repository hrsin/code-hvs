/**
 * Plain-language notes on the dashboard (ADR-079): fixed rules over the figures, no model and no
 * guessing. Each note is a list of parts; a `mark` part is a highlighted figure or name. Notes
 * come most useful first, and only when their figures exist and are big enough to mean something.
 */
import { channelName } from './channels';
import type { Dashboard } from './dashboard';

export type Part = { text: string; mark?: true };
export type Insight = Part[];

/** Below this many visits, shares swing too much to say anything. */
export const MIN_VISITS = 10;

const pct = (f: number): string => `${Math.round(f * 100)}%`;
const m = (text: string): Part => ({ text, mark: true });
const t = (text: string): Part => ({ text });
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function sourceNote(d: Dashboard): Insight | null {
  const [top] = d.sources.channels;
  if (!top || d.sources.visits < MIN_VISITS) return null;
  const f = top[1] / d.sources.visits;
  return [t('Most visits came from '), m(channelName(top[0])), t(` (${pct(f)}).`)];
}

function contactNote(d: Dashboard): Insight | null {
  const c = d.conversions;
  if (c.contacts === 0 || c.rate === null) return null;
  return [
    m(plural(c.contacts, 'contact signal')),
    t(' (messages, resume opens and email clicks): '),
    m(pct(c.rate)),
    t(' of visits.'),
  ];
}

function phoneNote(d: Dashboard): Insight | null {
  const total = d.top.devices.reduce((n, [, x]) => n + x, 0);
  const phones = d.top.devices.find(([k]) => k === 'phone')?.[1] ?? 0;
  if (total < MIN_VISITS || phones / total < 0.4) return null;
  return [
    m(pct(phones / total)),
    t(' of page views were on phones: check the phone layout first.'),
  ];
}

function projectNote(d: Dashboard): Insight | null {
  const [top] = d.top.projects;
  return top ? [m(top[0]), t(` is the most viewed project (${plural(top[1], 'view')}).`)] : null;
}

function errorNote(d: Dashboard): Insight | null {
  const [missing] = d.errors.notFound;
  if (missing) {
    return [
      m(plural(missing[1], 'page view')),
      t(' hit a missing page, most often '),
      m(missing[0]),
      t('.'),
    ];
  }
  const [js] = d.errors.js;
  return js
    ? [m(plural(js[1], 'page view')), t(' met a script error on '), m(js[0]), t('.')]
    : null;
}

function scrollNote(d: Dashboard): Insight | null {
  const project = d.scroll.find((r) => r.path.startsWith('/projects/') && r.readings >= 5);
  if (!project) return null;
  const end = project.reached[project.reached.length - 1] ?? 0;
  if (end >= 0.6) return null;
  return [t('Only '), m(pct(end)), t(' of readers reach the end of '), m(project.path), t('.')];
}

function speedNote(d: Dashboard): Insight | null {
  const all = d.vitals.lcp.regions.reduce(
    (acc, r) => [acc[0] + r.split[0], acc[1] + r.split[1], acc[2] + r.split[2]],
    [0, 0, 0],
  );
  const total = all[0] + all[1] + all[2];
  if (total < MIN_VISITS || all[2] / total < 0.2) return null;
  return [t('The main content loads slowly on '), m(pct(all[2] / total)), t(' of page loads.')];
}

export function insights(d: Dashboard, max = 3): Insight[] {
  const rules = [contactNote, sourceNote, errorNote, phoneNote, speedNote, scrollNote, projectNote];
  return rules
    .map((rule) => rule(d))
    .filter((note): note is Insight => note !== null)
    .slice(0, max);
}
