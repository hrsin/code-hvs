// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CONSENT_KEY,
  consentOf,
  createSender,
  markOwner,
  ownerCounted,
  setOwnerCounted,
  OWNER_KEY,
  SESSION_KEY,
  setConsent,
  shouldTrack,
  VISITOR_KEY,
} from '@core/analytics/client';

let n = 0;
const makeId = () => `id-${++n}`;
const env = (over: Partial<Parameters<typeof shouldTrack>[0]> = {}) => ({
  path: '/',
  search: '',
  dnt: false,
  gpc: false,
  storage: localStorage,
  ...over,
});

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  n = 0;
});

describe('shouldTrack', () => {
  it('stays quiet in the lab, in the heatmap frame, for DNT and GPC, and for the owner', () => {
    expect(shouldTrack(env())).toBe(true);
    expect(shouldTrack(env({ path: '/lab/analytics' }))).toBe(false);
    expect(shouldTrack(env({ path: '/lab' }))).toBe(false);
    expect(shouldTrack(env({ path: '/laboratory' }))).toBe(true);
    expect(shouldTrack(env({ search: '?heatmap=1' }))).toBe(false);
    expect(shouldTrack(env({ dnt: true }))).toBe(false);
    expect(shouldTrack(env({ gpc: true }))).toBe(false);
    localStorage.setItem(OWNER_KEY, '1');
    expect(shouldTrack(env())).toBe(false);
    localStorage.setItem(OWNER_KEY, 'off');
    expect(shouldTrack(env())).toBe(true);
  });
});

describe('the owner flag', () => {
  it("marks this browser as the owner's, unless the owner chose to be counted", () => {
    markOwner(localStorage);
    expect(localStorage.getItem(OWNER_KEY)).toBe('1');
    expect(ownerCounted(localStorage)).toBe(false);
    setOwnerCounted(localStorage, true);
    markOwner(localStorage);
    expect(localStorage.getItem(OWNER_KEY)).toBe('off');
    expect(ownerCounted(localStorage)).toBe(true);
    setOwnerCounted(localStorage, false);
    expect(localStorage.getItem(OWNER_KEY)).toBe('1');
  });
});

describe('consent', () => {
  it('creates the ID on Accept, keeps it, and deletes it on Decline', () => {
    expect(consentOf(localStorage)).toBeNull();
    setConsent(localStorage, true, makeId);
    const id = localStorage.getItem(VISITOR_KEY);
    expect(id).toBe('id-1');
    setConsent(localStorage, true, makeId);
    expect(localStorage.getItem(VISITOR_KEY)).toBe(id);
    expect(consentOf(localStorage)).toBe('yes');
    setConsent(localStorage, false, makeId);
    expect(localStorage.getItem(VISITOR_KEY)).toBeNull();
    expect(localStorage.getItem(CONSENT_KEY)).toBe('no');
  });
});

describe('createSender', () => {
  const sent: unknown[][] = [];
  const sender = () => {
    sent.length = 0;
    return createSender({
      send: (body) => sent.push(JSON.parse(body).events),
      storage: localStorage,
      session: sessionStorage,
      makeId,
    });
  };

  it('sends no visitor ID without consent, and the ID with it', () => {
    const s = sender();
    s.pageView('/', '', 1000, 800);
    s.flush();
    expect(sent[0]![0]).not.toHaveProperty('visitor');
    setConsent(localStorage, true, makeId);
    s.pageView('/projects', '', 1000, 800);
    s.flush();
    expect(sent[1]![0]).toMatchObject({
      t: 'view',
      path: '/projects',
      visitor: localStorage.getItem(VISITOR_KEY),
    });
  });

  it('sends the screen width as a whole number, and leaves out one the server would refuse', () => {
    const s = sender();
    for (const w of [1536.4, undefined, 0, Number.NaN, 30_000])
      s.pageView('/', '', 1000, 800, null, w);
    s.flush();
    expect(sent[0]!.map((e) => (e as { screen?: number }).screen)).toEqual([
      1536,
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('marks only the first view of a session as the start of a visit', () => {
    const s = sender();
    s.pageView('/', 'https://linkedin.com/', 1000, 800);
    s.pageView('/projects', '', 1000, 800);
    s.flush();
    const [a, b] = sent[0] as Record<string, unknown>[];
    expect(a).toMatchObject({ first: true, ref: 'https://linkedin.com/' });
    expect(b).not.toHaveProperty('first');
    expect(sessionStorage.getItem(SESSION_KEY)).toBe('1');
  });

  it('flushes at 20 events, and on leave with the visible time', () => {
    const s = sender();
    s.pageView('/', '', 1000, 800);
    for (let i = 0; i < 19; i += 1) s.click(0.5, 0.5);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toHaveLength(20);
    s.click(0.1, 0.1);
    s.leave(4200);
    expect(sent[1]).toEqual([
      { t: 'click', view: 'id-1', x: 0.1, y: 0.1 },
      { t: 'leave', view: 'id-1', ms: 4200 },
    ]);
  });

  it('sends INP rounded to whole ms and CLS to 4 decimals, only when measured', () => {
    const s = sender();
    const leaves = () => sent.flat().filter((e) => (e as { t: string }).t === 'leave');
    s.pageView('/', '', 1000, 800);
    s.leave(5000, { inp: 180.6, cls: 0.123456 });
    s.pageView('/a', '', 1000, 800);
    s.leave(5000);
    s.pageView('/b', '', 1000, 800);
    s.leave(5000, { inp: Number.NaN, cls: 0 });
    expect(leaves()).toEqual([
      { t: 'leave', view: 'id-1', ms: 5000, inp: 181, cls: 0.1235 },
      { t: 'leave', view: 'id-2', ms: 5000 },
      { t: 'leave', view: 'id-3', ms: 5000, cls: 0 },
    ]);
  });

  it('ignores clicks, timings and leaves before any page view, and rounds positions', () => {
    const s = sender();
    s.click(0.5, 0.5);
    s.leave(10);
    s.flush();
    expect(sent).toHaveLength(0);
    s.pageView('/', '', 1000, 800);
    s.click(0.123456, 1.4);
    s.speed(120.7, 900.2);
    s.flush();
    expect(sent[0]!.slice(1)).toEqual([
      { t: 'click', view: 'id-1', x: 0.1235, y: 1 },
      { t: 'speed', view: 'id-1', ttfb: 121, lcp: 900 },
    ]);
  });

  it('sends one leave per page view, however often leaving is reported', () => {
    const s = sender();
    s.pageView('/', '', 1000, 800);
    s.leave(3000);
    s.leave(0);
    s.flush();
    expect(sent.flat().filter((e) => (e as { t: string }).t === 'leave')).toHaveLength(1);
  });

  it('survives storage that throws', () => {
    const broken = {
      getItem: vi.fn(() => {
        throw new Error('denied');
      }),
      setItem: vi.fn(() => {
        throw new Error('denied');
      }),
      removeItem: vi.fn(),
    } as unknown as Storage;
    expect(shouldTrack(env({ storage: broken }))).toBe(true);
    const s = createSender({ send: () => undefined, storage: broken, session: broken, makeId });
    expect(() => s.pageView('/', '', 1, 1)).not.toThrow();
  });
});
