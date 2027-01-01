// @vitest-environment jsdom
/** ADR-079: channels, link kinds, scroll depth, conversions and errors, end to end. */
import { beforeEach, describe, expect, it } from 'vitest';
import { channelOf, campaignKey } from '@core/analytics/channels';
import { createSender, utmOf } from '@core/analytics/client';
import { moreFigures } from '@core/analytics/dashboardMore';
import { cleanEvent, parseBatch, type StoredEvent } from '@core/analytics/events';
import { classifyLink, isActKind, scrollFraction } from '@core/analytics/links';
import { readSummary } from '@core/analytics/readSummary';
import { emptySummary, mergeSummaries, summarize } from '@core/analytics/summary';

const ORIGIN = 'https://code-hvs.com';
const extras = { emails: 0, emailDays: {}, dropped: 0, returningVisitors: new Set<string>() };
const base = { at: 1, country: 'IN', continent: 'AS', device: 'desktop' as const };

describe('channelOf', () => {
  it('lets a UTM tag win over the referrer', () => {
    expect(channelOf({ source: 'resume' }, 'linkedin.com')).toBe('resume');
    expect(channelOf({ source: 'linkedin' }, undefined)).toBe('linkedin');
    expect(channelOf({ source: 'spring', medium: 'email' }, undefined)).toBe('email');
    expect(channelOf({ source: 'meetup' }, undefined)).toBe('campaign');
  });

  it('reads known referrers, and calls no referrer direct', () => {
    expect(channelOf(undefined, 'lnkd.in')).toBe('linkedin');
    expect(channelOf(undefined, 'github.com')).toBe('github');
    expect(channelOf(undefined, 'google.co.in')).toBe('search');
    expect(channelOf(undefined, 'news.ycombinator.com')).toBe('social');
    expect(channelOf(undefined, 'example.org')).toBe('referral');
    expect(channelOf(undefined, undefined)).toBe('direct');
  });

  it('names campaigns by source and campaign', () => {
    expect(campaignKey({ source: 'linkedin', campaign: 'jobs' })).toBe('linkedin / jobs');
    expect(campaignKey({ source: 'resume' })).toBe('resume');
  });
});

describe('classifyLink', () => {
  it('knows the resume, email and profiles', () => {
    expect(classifyLink('/resume.pdf', ORIGIN, '/')).toBe('resume');
    expect(classifyLink('mailto:a@b.c', ORIGIN, '/contact')).toBe('email');
    expect(classifyLink('https://www.linkedin.com/in/x', ORIGIN, '/')).toBe('linkedin');
    expect(classifyLink('https://github.com/hrsin', ORIGIN, '/')).toBe('github');
    expect(classifyLink('https://github.com/hrsin/repo', ORIGIN, '/')).toBe('repo');
  });

  it('calls an external link on a project page its demo, elsewhere outbound', () => {
    expect(classifyLink('https://demo.example', ORIGIN, '/projects/rig')).toBe('demo');
    expect(classifyLink('https://demo.example', ORIGIN, '/about')).toBe('out');
  });

  it('ignores in-site links and odd schemes', () => {
    expect(classifyLink('/projects', ORIGIN, '/')).toBeNull();
    expect(classifyLink('tel:123', ORIGIN, '/')).toBeNull();
    expect(classifyLink('javascript:void(0)', ORIGIN, '/')).toBeNull();
    expect(isActKind('demo')).toBe(true);
    expect(isActKind('nope')).toBe(false);
  });

  it('works out scroll depth, with short pages fully read', () => {
    expect(scrollFraction(0, 800, 600)).toBe(1);
    expect(scrollFraction(0, 800, 3200)).toBe(0.25);
    expect(scrollFraction(2400, 800, 3200)).toBe(1);
  });
});

describe('the browser sender', () => {
  let sent: { events: Record<string, unknown>[] }[] = [];
  let n = 0;
  const make = () =>
    createSender({
      send: (b) => sent.push(JSON.parse(b)),
      storage: localStorage,
      session: sessionStorage,
      makeId: () => `v${++n}`,
    });
  beforeEach(() => {
    sent = [];
    n = 0;
    sessionStorage.clear();
  });

  it('reads clean UTM tags only', () => {
    expect(utmOf('?utm_source=LinkedIn&utm_campaign=jobs')).toEqual({
      source: 'LinkedIn',
      campaign: 'jobs',
    });
    expect(utmOf('?utm_medium=email')).toBeNull();
    expect(utmOf('?utm_source=<script>')).toBeNull();
  });

  it('tags only the first view, sends acts at once and each error kind once', () => {
    const s = make();
    s.pageView('/', '', 1, 1, { source: 'resume' });
    s.pageView('/about', '', 1, 1, { source: 'resume' });
    s.act('resume');
    s.error('js');
    s.error('js');
    s.leave(12_000, {}, 0.8);
    const all = sent.flatMap((b) => b.events);
    expect(all.filter((e) => e.t === 'view').map((e) => e.utm)).toEqual([
      { source: 'resume' },
      undefined,
    ]);
    expect(all.filter((e) => e.t === 'error')).toHaveLength(1);
    expect(all.find((e) => e.t === 'leave')?.scroll).toBe(0.8);
    expect(sent.length).toBeGreaterThanOrEqual(2); // the act flushed before the leave
  });

  it('passes the collector schema', () => {
    const s = make();
    s.pageView('/', '', 1, 1, { source: 'linkedin', medium: 'social' });
    s.act('demo');
    s.error('notfound');
    s.leave(1, {}, 0.5);
    for (const b of sent) expect(parseBatch(b)).not.toBeNull();
  });
});

describe('summaries and figures', () => {
  const ctx = { now: 5, country: 'IN', userAgent: 'Mozilla', host: 'code-hvs.com' };
  const view = (id: string, path: string, more: object = {}): StoredEvent =>
    ({ ...base, t: 'view', view: id, path, w: 1200, h: 800, ...more }) as StoredEvent;
  const events: StoredEvent[] = [
    cleanEvent(
      {
        t: 'view',
        view: 'a',
        path: '/',
        w: 1200,
        h: 800,
        first: true,
        utm: { source: 'LinkedIn', campaign: 'Jobs' },
      },
      ctx,
    ),
    view('b', '/projects/rig'),
    view('c', '/gone', { first: true, refHost: 'google.com' }),
    { ...base, t: 'leave', view: 'a', ms: 15_000, scroll: 1 },
    { ...base, t: 'leave', view: 'b', ms: 3_000, scroll: 0.4 },
    { ...base, t: 'act', view: 'a', kind: 'resume' },
    { ...base, t: 'act', view: 'b', kind: 'demo' },
    { ...base, t: 'error', view: 'c', kind: 'notfound' },
  ];

  it('counts channels, campaigns, landings, engagement, scroll, acts and errors', () => {
    const s = summarize(events, { ...extras, emails: 1 });
    expect(s.channels).toEqual({ linkedin: 1, search: 1 });
    expect(s.campaigns).toEqual({ 'linkedin / jobs': 1 });
    expect(s.landings).toEqual({ '/': 1, '/gone': 1 });
    expect(s.engaged).toBe(1);
    expect(s.scroll['/projects/rig']).toEqual([1, 1, 0, 0, 0]);
    expect(s.acts).toEqual({ resume: 1, demo: 1 });
    expect(s.errors).toEqual({ 'notfound|/gone': 1 });
  });

  it('merges, and reads old summaries without the new fields', () => {
    const s = summarize(events, extras);
    const twice = mergeSummaries(s, s);
    expect(twice.scroll['/']).toEqual([2, 2, 2, 2, 2]);
    expect(twice.acts.resume).toBe(2);
    const old = readSummary({ views: 3 });
    expect(old.acts).toEqual({});
    expect(old.engaged).toBe(0);
    expect(readSummary(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  it('works out the dashboard figures, null when there is nothing to divide by', () => {
    const f = moreFigures(summarize(events, extras), 1);
    expect(f.conversions).toMatchObject({ messages: 1, resume: 1, demo: 1, contacts: 2 });
    expect(f.conversions.rate).toBe(1); // 2 contacts over 2 visits
    expect(f.sources.channels[0]).toEqual(['linkedin', 1]);
    expect(f.engagement.rate).toBe(0.5);
    expect(f.engagement.pagesPerVisit).toBe(1.5);
    expect(f.errors.notFound).toEqual([['/gone', 1]]);
    const none = moreFigures(emptySummary(), 0);
    expect(none.conversions.rate).toBeNull();
    expect(none.engagement).toEqual({ rate: null, pagesPerVisit: null });
    expect(none.sources.channels).toEqual([]);
  });
});
