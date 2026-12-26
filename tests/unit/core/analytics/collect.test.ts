import { describe, expect, it } from 'vitest';
import { ANALYTICS_RATE_LIMIT, handleCollect } from '@core/analytics/collect';
import { createMemoryStore } from '@core/analytics/store';
import { createRateLimiter } from '@core/contact/rateLimit';
import { publicPages } from '@core/content/publicPages';

const CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';
const NOW = Date.UTC(2026, 11, 18, 12);
const view = { t: 'view', view: 'v1', path: '/', w: 1440, h: 900, first: true };
const click = { t: 'click', view: 'v1', x: 0.5, y: 0.5 };
const pages = new Set(publicPages(['alpha']));

function setup(cap?: number) {
  const store = createMemoryStore();
  const limiter = createRateLimiter({ ...ANALYTICS_RATE_LIMIT, now: () => NOW });
  const send = (body: unknown, over: Record<string, unknown> = {}) =>
    handleCollect(
      {
        body,
        bytes: 200,
        ip: '203.0.113.9',
        userAgent: CHROME,
        country: 'IN',
        host: 'code-hvs.com',
        ...over,
      },
      { store, limiter, now: NOW, pages, ...(cap === undefined ? {} : { cap }) },
    );
  const stored = () => store.rawEvents(0, NOW + 1);
  return { store, send, stored };
}

describe('handleCollect', () => {
  it('stores only a scrambled visitor ID, never the one the browser sent', async () => {
    const { send, stored } = setup();
    const id = '2f1c7a0e-9a43-4b1e-8d3a-5c0e7b9f1a22';
    expect(await send({ events: [{ ...view, visitor: id }] })).toEqual({ status: 204 });
    const [row] = await stored();
    expect(JSON.stringify(row)).not.toContain(id);
    expect((row as { visitor?: string }).visitor).toMatch(/^[0-9a-f]{64}$/);
  });

  it('refuses page addresses outside the public site', async () => {
    const { send, stored } = setup();
    for (const path of [
      '/lab/logout',
      '/api/collect',
      '//evil.example',
      '/\\evil',
      '/./lab/logout',
      '/projects/../lab',
    ]) {
      expect(await send({ events: [{ ...view, path }] }), path).toEqual({ status: 400 });
    }
    expect(await stored()).toEqual([]);
  });

  it('stores a valid batch with country and continent, and nothing about the client', async () => {
    const { send, stored } = setup();
    expect(await send({ events: [view, click] })).toEqual({ status: 204 });
    const rows = await stored();
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ country: 'IN', continent: 'AS', at: NOW });
    expect(JSON.stringify(rows)).not.toMatch(/203\.0\.113\.9|Chrome/);
  });

  it('drops events quietly without a database', async () => {
    const limiter = createRateLimiter(ANALYTICS_RATE_LIMIT);
    const r = await handleCollect(
      { body: { events: [view] }, bytes: 10, ip: 'a', userAgent: CHROME, country: null, host: 'h' },
      { store: null, limiter, now: NOW, pages },
    );
    expect(r).toEqual({ status: 204 });
  });

  it('ignores bots', async () => {
    const { send, stored } = setup();
    expect(await send({ events: [view] }, { userAgent: 'Googlebot/2.1' })).toEqual({ status: 204 });
    expect(await stored()).toEqual([]);
  });

  it('refuses oversized, too frequent and malformed batches, storing nothing', async () => {
    const { send, stored } = setup();
    expect(await send({ events: [view] }, { bytes: 20_000 })).toEqual({ status: 413 });
    expect(await send('nonsense')).toEqual({ status: 400 });
    expect(await send({ events: [{ ...view, t: 'scroll' }] })).toEqual({ status: 400 });
    expect(await stored()).toEqual([]);
    for (let i = 0; i < 58; i += 1) await send({ events: [] });
    expect(await send({ events: [] })).toEqual({ status: 429 });
  });

  it('needs the page view first', async () => {
    const { send, stored } = setup();
    expect(await send({ events: [click] })).toEqual({ status: 400 });
    expect(await stored()).toEqual([]);
    await send({ events: [view] });
    expect(await send({ events: [click] })).toEqual({ status: 204 });
    expect(await stored()).toHaveLength(2);
  });

  it('drops views of pages the site does not have, with what belongs to them (ADR-121)', async () => {
    const { send, stored } = setup();
    const ghost = { ...view, view: 'ghost', path: '/tmp-analytics-preview' };
    const ghostClick = { ...click, view: 'ghost' };
    expect(await send({ events: [ghost, ghostClick] })).toEqual({ status: 204 });
    expect(await stored()).toEqual([]);
    // A real page in the same batch is still kept.
    expect(await send({ events: [ghost, ghostClick, view, click] })).toEqual({ status: 204 });
    expect((await stored()).map((r) => r.view)).toEqual(['v1', 'v1']);
    // A later event for the dropped view has no view to belong to, as before.
    expect(await send({ events: [{ t: 'leave', view: 'ghost', ms: 1000 }] })).toEqual({
      status: 400,
    });
  });

  it('keeps a missing page that the 404 page reported, and what it sends later (ADR-121)', async () => {
    const { send, stored } = setup();
    const gone = { ...view, view: 'v404', path: '/old-link' };
    const report = { t: 'error', view: 'v404', kind: 'notfound' };
    expect(await send({ events: [gone, report] })).toEqual({ status: 204 });
    expect(await send({ events: [{ t: 'leave', view: 'v404', ms: 1000 }] })).toEqual({
      status: 204,
    });
    expect(await stored()).toMatchObject([
      { t: 'view', path: '/old-link' },
      { t: 'error', kind: 'notfound' },
      { t: 'leave' },
    ]);
    // Another problem, or another view's report, does not make a page of an unknown path.
    const other = { ...view, view: 'v2', path: '/dev-only' };
    await send({ events: [other, { ...report, view: 'v2', kind: 'js' }] });
    await send({ events: [other, { ...report }] });
    expect((await stored()).filter((r) => r.view === 'v2')).toEqual([]);
  });

  it('stores a real page under one spelling', async () => {
    const { send, stored } = setup();
    await send({ events: [{ ...view, path: '/projects/alpha/' }] });
    expect(await stored()).toMatchObject([{ path: '/projects/alpha' }]);
  });

  it('stops storing at the daily cap, and counts what it dropped', async () => {
    const { send, stored, store } = setup(3);
    await send({ events: [view, click, click] });
    expect(await send({ events: [click, click] })).toEqual({ status: 204 });
    expect(await stored()).toHaveLength(3);
    expect(await store.dropped(0, NOW + 1)).toBe(2);
  });
});
