import { describe, expect, it } from 'vitest';
import {
  cleanEvent,
  deviceClass,
  isBot,
  parseBatch,
  projectSlug,
  type ClientEvent,
} from '@core/analytics/events';
import { continentOf } from '@core/analytics/continents';

const CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPAD =
  'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

const view: ClientEvent = { t: 'view', view: 'v1', path: '/', w: 1440, h: 900, first: true };
const ok: ClientEvent[] = [
  view,
  { t: 'leave', view: 'v1', ms: 4000 },
  { t: 'click', view: 'v1', x: 0.5, y: 0.2 },
  { t: 'speed', view: 'v1', ttfb: 120, lcp: 900 },
];
const batch = (events: unknown[]) => ({ events });

describe('parseBatch', () => {
  it('accepts one valid event of each type', () => {
    expect(parseBatch(batch(ok))).toEqual(ok);
  });

  it('accepts INP and CLS on a leave and refuses out-of-range ones', () => {
    const leave = { t: 'leave', view: 'v1', ms: 1 };
    const ok = { ...leave, inp: 120, cls: 0.03 };
    expect(parseBatch(batch([ok]))).toEqual([ok]);
    expect(parseBatch(batch([{ ...leave, cls: 11 }]))).toBeNull();
    expect(parseBatch(batch([{ ...leave, inp: -1 }]))).toBeNull();
  });

  it('refuses the whole batch for any bad event', () => {
    const bad: unknown[] = [
      { ...view, t: 'scroll' },
      { t: 'click', view: 'v1', x: 1.2, y: 0.1 },
      { ...view, path: 'projects' },
      { ...view, path: '/projects?x=1' },
      { ...view, view: 'x'.repeat(65) },
      { t: 'leave', ms: 10 },
    ];
    for (const b of bad) expect(parseBatch(batch([view, b]))).toBeNull();
    expect(parseBatch(batch(Array.from({ length: 51 }, () => view)))).toBeNull();
    expect(parseBatch('{"events":[]}')).toBeNull();
    expect(parseBatch(null)).toBeNull();
  });
});

describe('cleanEvent', () => {
  const ctx = { now: 1_700_000_000_000, country: 'IN', userAgent: CHROME, host: 'code-hvs.com' };

  it('keeps only the referring host, without www', () => {
    const e = cleanEvent({ ...view, ref: 'https://www.linkedin.com/feed/?x=1' }, ctx);
    expect(e).toMatchObject({ refHost: 'linkedin.com', at: ctx.now });
    expect(e).not.toHaveProperty('ref');
  });

  it('drops a referrer from the site itself', () => {
    const e = cleanEvent({ ...view, ref: 'https://code-hvs.com/projects' }, ctx);
    expect(e).not.toHaveProperty('refHost');
    expect(e).not.toHaveProperty('ref');
  });

  it('adds country, continent and device class', () => {
    expect(cleanEvent(view, ctx)).toMatchObject({
      country: 'IN',
      continent: 'AS',
      device: 'desktop',
    });
    expect(cleanEvent(view, { ...ctx, country: null })).toMatchObject({
      country: null,
      continent: null,
    });
  });
});

describe('helpers', () => {
  it('spots bots', () => {
    expect(isBot('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true);
    expect(isBot('Mozilla/5.0 HeadlessChrome/140.0')).toBe(true);
    expect(isBot('')).toBe(true);
    expect(isBot(CHROME)).toBe(false);
  });

  it('classes devices', () => {
    expect(deviceClass(390, IPHONE)).toBe('phone');
    expect(deviceClass(820, IPAD)).toBe('tablet');
    expect(deviceClass(1440, CHROME)).toBe('desktop');
  });

  it('keeps the class of a computer screen, never its width', () => {
    const ctx = { now: 0, country: null, host: 'x', userAgent: CHROME };
    const kept = (screen: number | undefined, userAgent = CHROME) =>
      cleanEvent({ ...view, ...(screen === undefined ? {} : { screen }) } as ClientEvent, {
        ...ctx,
        userAgent,
      }) as Record<string, unknown>;
    expect(kept(1536)).toMatchObject({ device: 'desktop', screenClass: 'laptop' });
    expect(kept(2560)).toMatchObject({ device: 'desktop', screenClass: 'large' });
    for (const e of [kept(1536), kept(undefined), kept(390, IPHONE)])
      expect(e).not.toHaveProperty('screen');
    // an older open page, a width of 0 and a phone: no class
    for (const e of [kept(undefined), kept(0), kept(390, IPHONE)])
      expect(e).not.toHaveProperty('screenClass');
  });

  it('takes a view with or without a screen width, and refuses a mad one', () => {
    expect(parseBatch(batch([view]))).toHaveLength(1);
    expect(parseBatch(batch([{ ...view, screen: 1920 }]))).toHaveLength(1);
    for (const screen of [-1, 1.5, 20_001, '1920'])
      expect(parseBatch(batch([{ ...view, screen }]))).toBeNull();
  });

  it('maps countries to continents', () => {
    expect(continentOf('IN')).toBe('AS');
    expect(continentOf('de')).toBe('EU');
    expect(continentOf('US')).toBe('NA');
    expect(continentOf('ZZ')).toBeNull();
    expect(continentOf(null)).toBeNull();
  });

  it('finds the project in a path', () => {
    expect(projectSlug('/projects/daq-board')).toBe('daq-board');
    expect(projectSlug('/projects/daq-board/')).toBe('daq-board');
    expect(projectSlug('/projects')).toBeNull();
    expect(projectSlug('/projects/a/b')).toBeNull();
  });
});
