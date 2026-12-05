// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  INVITE_FAILED_PATH,
  login,
  LOGIN_ERROR,
  LOGIN_RATE_ERROR,
  LOGIN_RATE_LIMIT,
  redeemInvite,
} from '@core/lab/access';
import { SESSION_MAX_MS, signInvite, verifySession } from '@core/lab/auth';
import { createRateLimiter } from '@core/contact/rateLimit';

const SECRET = 'unit-test-lab-secret-0123456789-abcdef';
const PASSWORD = 'unit-test-password';
const NOW = 1_800_000_000_000;
const DAY = 86_400_000;

const deps = (over = {}) => ({
  limiter: createRateLimiter({ ...LOGIN_RATE_LIMIT, now: () => NOW }),
  secret: SECRET,
  password: PASSWORD,
  now: NOW,
  ...over,
});

describe('login', () => {
  it('the right password gives an owner session for 7 days and a safe next', async () => {
    const r = await login({ password: PASSWORD, next: '/lab/ui', ip: '1.1.1.1' }, deps());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.location).toBe('/lab/ui');
    expect(r.session.options).toMatchObject({ httpOnly: true, secure: true, path: '/lab' });
    expect(r.session.options.maxAge).toBe(SESSION_MAX_MS / 1000);
    const v = await verifySession(r.session.token, SECRET, NOW);
    expect(v.ok && v.claims.scope).toEqual(['/lab']);
  });

  it('an unsafe next falls back to /lab', async () => {
    for (const next of ['https://evil.example', '//evil', '/projects', null, 42]) {
      const r = await login({ password: PASSWORD, next, ip: `n${String(next)}` }, deps());
      expect(r.ok && r.location).toBe('/lab');
    }
  });

  it('every wrong attempt gets the same 401 message', async () => {
    const d = deps();
    for (const password of ['nope', '', PASSWORD.toUpperCase(), undefined, ['x']]) {
      const r = await login({ password, next: '/lab', ip: `w${String(password)}` }, d);
      expect(r).toEqual({ ok: false, status: 401, error: LOGIN_ERROR });
    }
  });

  it('allows 5 tries per 15 minutes per client, then 429 with Retry-After', async () => {
    const d = deps();
    for (let i = 0; i < 5; i++) {
      expect((await login({ password: 'x', next: null, ip: 'a' }, d)).ok).toBe(false);
    }
    const blocked = await login({ password: PASSWORD, next: null, ip: 'a' }, d);
    expect(blocked).toMatchObject({ ok: false, status: 429, error: LOGIN_RATE_ERROR });
    expect(!blocked.ok && blocked.retryAfterSec).toBe(15 * 60);
    // Another client is unaffected.
    expect((await login({ password: PASSWORD, next: null, ip: 'b' }, d)).ok).toBe(true);
  });

  it('fails closed without a password or secret configured', async () => {
    for (const over of [{ password: undefined }, { password: '' }, { secret: undefined }]) {
      const r = await login({ password: '', next: null, ip: 'c' }, deps(over));
      expect(r).toMatchObject({ ok: false, status: 503 });
    }
  });
});

describe('redeemInvite', () => {
  it('becomes a session with the invite scope, redirecting to its first path', async () => {
    const token = await signInvite(
      { exp: NOW + 3 * DAY, scope: ['/lab/projects/foo', '/lab/ui'] },
      SECRET,
      NOW,
    );
    const r = await redeemInvite(token, SECRET, NOW);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.location).toBe('/lab/projects/foo');
    expect(r.location).not.toContain('token');
    const v = await verifySession(r.session.token, SECRET, NOW);
    expect(v.ok && v.claims.scope).toEqual(['/lab/projects/foo', '/lab/ui']);
    expect(v.ok && v.claims.exp).toBe(NOW + 3 * DAY);
  });

  it('the session never outlives 7 days, even for a 30-day invite', async () => {
    const token = await signInvite({ exp: NOW + 30 * DAY, scope: ['/lab/ui'] }, SECRET, NOW);
    const r = await redeemInvite(token, SECRET, NOW);
    expect(r.ok && r.session.options.maxAge).toBe(7 * 86_400);
  });

  it('a bad, expired, foreign or missing invite goes to the login page', async () => {
    const expired = await signInvite({ exp: NOW + DAY, scope: ['/lab/ui'] }, SECRET, NOW);
    const foreign = await signInvite(
      { exp: NOW + DAY, scope: ['/lab/ui'] },
      'another-secret-0123456789-abcdefghijkl',
      NOW,
    );
    for (const [token, now] of [
      [expired, NOW + 2 * DAY],
      [foreign, NOW],
      ['junk.token', NOW],
      [null, NOW],
    ] as const) {
      expect(await redeemInvite(token, SECRET, now)).toEqual({
        ok: false,
        location: INVITE_FAILED_PATH,
      });
    }
    expect((await redeemInvite(expired, undefined, NOW)).ok).toBe(false);
  });
});
