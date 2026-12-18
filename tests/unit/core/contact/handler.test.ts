import { describe, expect, it, vi } from 'vitest';
import { handleContact, type ContactDeps } from '@core/contact/handler';
import type { ContactProvider } from '@core/contact/provider';
import { createRateLimiter } from '@core/contact/rateLimit';

const VALID = {
  name: 'Ada',
  email: 'ada@example.com',
  subject: 'other',
  message: 'Twenty characters at least, surely.',
  website: '',
  elapsedMs: 4000,
};
const body = (v: unknown) => async () => v;
const provider = (result: Awaited<ReturnType<ContactProvider['send']>>) => ({
  name: 'fake',
  send: vi.fn(async () => result),
});
const deps = (over: Partial<ContactDeps> = {}): ContactDeps => ({
  limiter: createRateLimiter({ limit: 5, windowMs: 60_000 }),
  provider: provider({ ok: true }),
  email: 'me@example.com',
  ...over,
});
const MAILTO = 'mailto:me@example.com';

describe('handleContact', () => {
  it('sends a valid message: 200 { ok: true }', async () => {
    const d = deps();
    expect(await handleContact(body(VALID), 'ip', d)).toEqual({ status: 200, body: { ok: true } });
    expect(d.provider!.send).toHaveBeenCalledWith({
      name: 'Ada',
      email: 'ada@example.com',
      subject: 'other',
      message: VALID.message,
    });
  });

  it('tells the analytics count about real sends only, never bots or failures', async () => {
    const onSent = vi.fn();
    await handleContact(body(VALID), 'ip', deps({ onSent }));
    expect(onSent).toHaveBeenCalledTimes(1);
    await handleContact(body({ ...VALID, website: 'x' }), 'ip2', deps({ onSent }));
    await handleContact(
      body(VALID),
      'ip3',
      deps({ onSent, provider: provider({ ok: false, reason: 'rejected' }) }),
    );
    expect(onSent).toHaveBeenCalledTimes(1);
    const failing = vi.fn(async () => {
      throw new Error('db down');
    });
    expect(await handleContact(body(VALID), 'ip4', deps({ onSent: failing }))).toEqual({
      status: 200,
      body: { ok: true },
    });
  });

  it('invalid input: 422 with field messages and the mailto, nothing sent', async () => {
    const d = deps();
    const r = await handleContact(body({ ...VALID, email: 'nope' }), 'ip', d);
    expect(r.status).toBe(422);
    expect(r.body).toEqual({
      ok: false,
      error: 'invalid',
      fields: { email: expect.any(String) },
      mailto: MAILTO,
    });
    expect(d.provider!.send).not.toHaveBeenCalled();
  });

  it('bots get a quiet 200 and nothing is sent', async () => {
    const d = deps();
    expect(await handleContact(body({ ...VALID, website: 'x' }), 'ip', d)).toEqual({
      status: 200,
      body: { ok: true },
    });
    expect(d.provider!.send).not.toHaveBeenCalled();
  });

  it('unreadable body: 400 bad_request', async () => {
    const r = await handleContact(
      async () => {
        throw new SyntaxError('bad json');
      },
      'ip',
      deps(),
    );
    expect(r).toEqual({ status: 400, body: { ok: false, error: 'bad_request', mailto: MAILTO } });
  });

  it('no provider (production without a key): 503 unavailable with the mailto', async () => {
    const r = await handleContact(body(VALID), 'ip', deps({ provider: null }));
    expect(r).toEqual({ status: 503, body: { ok: false, error: 'unavailable', mailto: MAILTO } });
  });

  it('provider failures: config → 500 send_failed, transient → 503 unavailable; logged without content', async () => {
    const log = vi.fn();
    const rejected = await handleContact(
      body(VALID),
      'ip',
      deps({ provider: provider({ ok: false, reason: 'rejected' }), log }),
    );
    expect(rejected).toEqual({
      status: 500,
      body: { ok: false, error: 'send_failed', mailto: MAILTO },
    });
    for (const reason of ['unavailable', 'network'] as const) {
      const r = await handleContact(
        body(VALID),
        'ip',
        deps({ provider: provider({ ok: false, reason }), log }),
      );
      expect(r.status).toBe(503);
    }
    expect(log.mock.calls.flat().join(' ')).not.toContain('Twenty characters');
  });

  it('rate limit runs first, per client: 429 with Retry-After in seconds', async () => {
    const d = deps({ limiter: createRateLimiter({ limit: 2, windowMs: 90_500 }) });
    await handleContact(body(VALID), 'a', d);
    await handleContact(body({}), 'a', d); // invalid attempts count too
    const read = vi.fn(body(VALID));
    const r = await handleContact(read, 'a', d);
    expect(r.status).toBe(429);
    expect(r.body).toMatchObject({ error: 'rate_limited', mailto: MAILTO });
    expect(Number(r.headers!['Retry-After'])).toBeGreaterThanOrEqual(90);
    expect(read).not.toHaveBeenCalled(); // the body is not even read
    expect((await handleContact(body(VALID), 'b', d)).status).toBe(200);
  });
});
