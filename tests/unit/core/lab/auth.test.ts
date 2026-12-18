// @vitest-environment node
// Web Crypto as the server runs it (Node / Vercel), not jsdom's.
import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  checkPassword,
  INVITE_MAX_MS,
  isScopePath,
  scopeAllows,
  SESSION_MAX_MS,
  signInvite,
  signSession,
  timingSafeEqual,
  verifyInvite,
  verifySession,
} from '@core/lab/auth';

const SECRET = 'test-secret-0123456789-abcdefghijklmnop';
const OTHER = 'another-secret-0123456789-abcdefghijkl';
const NOW = Date.UTC(2026, 11, 5, 12);
const DAY = 24 * 60 * 60 * 1000;
const owner = { iat: NOW, exp: NOW + 7 * DAY, scope: ['/lab'] };

/** Replace the claims part, keeping the old signature (an attacker's edit). */
function reclaim(token: string, edit: (c: Record<string, unknown>) => void): string {
  const [body, sig] = token.split('.') as [string, string];
  const claims = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  edit(claims);
  return `${Buffer.from(JSON.stringify(claims)).toString('base64url')}.${sig}`;
}

describe('sessions', () => {
  it('a valid session verifies and returns its claims', async () => {
    const token = await signSession(owner, SECRET);
    expect(token).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
    expect(await verifySession(token, SECRET, NOW + DAY)).toEqual({ ok: true, claims: owner });
  });

  it('expired: at and after exp', async () => {
    const token = await signSession(owner, SECRET);
    expect(await verifySession(token, SECRET, owner.exp)).toEqual({ ok: false, reason: 'expired' });
    expect(await verifySession(token, SECRET, owner.exp + 1)).toMatchObject({ reason: 'expired' });
  });

  it('issued in the future beyond clock skew is refused', async () => {
    const token = await signSession(owner, SECRET);
    expect(await verifySession(token, SECRET, NOW - 2 * 60_000)).toMatchObject({
      reason: 'not-yet-valid',
    });
    expect((await verifySession(token, SECRET, NOW - 30_000)).ok).toBe(true);
  });

  it('tampered claims, signature or format are refused', async () => {
    const token = await signSession({ ...owner, scope: ['/lab/projects/a'] }, SECRET);
    const widened = reclaim(token, (c) => (c.scope = ['/lab']));
    expect(await verifySession(widened, SECRET, NOW)).toMatchObject({ reason: 'signature' });
    const extended = reclaim(token, (c) => (c.exp = NOW + 6 * DAY + 1));
    expect(await verifySession(extended, SECRET, NOW)).toMatchObject({ reason: 'signature' });

    const [body, sig] = token.split('.') as [string, string];
    const flipped = sig.slice(0, -2) + (sig.at(-2) === 'A' ? 'B' : 'A') + sig.at(-1);
    expect(await verifySession(`${body}.${flipped}`, SECRET, NOW)).toMatchObject({
      ok: false,
    });
    for (const bad of [
      '',
      'x',
      `${body}`,
      `${body}.`,
      `.${sig}`,
      `${token}.x`,
      `${body}.${sig}=`,
      42,
      null,
    ]) {
      expect((await verifySession(bad, SECRET, NOW)).ok, String(bad)).toBe(false);
    }
  });

  it('a token signed with another secret is refused', async () => {
    const token = await signSession(owner, OTHER);
    expect(await verifySession(token, SECRET, NOW)).toEqual({ ok: false, reason: 'signature' });
  });

  it('an invite is not a session, and a session is not an invite', async () => {
    const invite = await signInvite({ exp: NOW + DAY, scope: ['/lab'] }, SECRET, NOW);
    expect(await verifySession(invite, SECRET, NOW)).toEqual({ ok: false, reason: 'type' });
    const session = await signSession(owner, SECRET);
    expect(await verifyInvite(session, SECRET, NOW)).toEqual({ ok: false, reason: 'type' });
  });

  it('refuses to sign lifetimes over 7 days, bad times or bad scopes', async () => {
    await expect(
      signSession({ ...owner, exp: NOW + SESSION_MAX_MS + 1 }, SECRET),
    ).rejects.toThrow();
    await expect(signSession({ ...owner, exp: NOW }, SECRET)).rejects.toThrow();
    for (const scope of [
      [],
      ['/'],
      ['/labs'],
      ['/lab/'],
      ['/lab/../projects'],
      ['/lab//x'],
      ['lab'],
      ['/lab/a?b'],
      ['/lab/%2e%2e'],
    ]) {
      await expect(
        signSession({ ...owner, scope }, SECRET),
        JSON.stringify(scope),
      ).rejects.toThrow();
    }
  });

  it('refuses short secrets (fail closed)', async () => {
    await expect(signSession(owner, 'short')).rejects.toThrow(/at least 32/);
    await expect(verifySession('a.b', '')).rejects.toThrow(/at least 32/);
  });
});

describe('invites', () => {
  it('a valid invite verifies with its scope', async () => {
    const token = await signInvite(
      { exp: NOW + 7 * DAY, scope: ['/lab/projects/lab-sample'] },
      SECRET,
      NOW,
    );
    expect(await verifyInvite(token, SECRET, NOW + DAY)).toEqual({
      ok: true,
      claims: { iat: NOW, exp: NOW + 7 * DAY, scope: ['/lab/projects/lab-sample'] },
    });
  });

  it('expired, other-secret, too long', async () => {
    const token = await signInvite({ exp: NOW + DAY, scope: ['/lab'] }, SECRET, NOW);
    expect(await verifyInvite(token, SECRET, NOW + DAY)).toMatchObject({ reason: 'expired' });
    expect(await verifyInvite(token, OTHER, NOW)).toMatchObject({ reason: 'signature' });
    await expect(
      signInvite({ exp: NOW + INVITE_MAX_MS + 1, scope: ['/lab'] }, SECRET, NOW),
    ).rejects.toThrow();
  });
});

describe('scope', () => {
  it('validates scope paths', () => {
    expect(isScopePath('/lab')).toBe(true);
    expect(isScopePath('/lab/projects/lab-sample')).toBe(true);
    for (const p of ['/', '/labx', '/lab/', '/lab/a/../b', '/lab/a b', 'lab/a', '/lab//a', 7]) {
      expect(isScopePath(p), String(p)).toBe(false);
    }
  });

  it('wrong scope: a route outside the prefixes is not allowed (segment-wise)', () => {
    const scope = ['/lab/projects/foo'];
    expect(scopeAllows(scope, '/lab/projects/foo')).toBe(true);
    expect(scopeAllows(scope, '/lab/projects/foo/')).toBe(true);
    expect(scopeAllows(scope, '/lab/projects/foo/demo')).toBe(true);
    expect(scopeAllows(scope, '/lab/projects/foobar')).toBe(false);
    expect(scopeAllows(scope, '/lab/projects/bar')).toBe(false);
    expect(scopeAllows(scope, '/lab')).toBe(false);
    expect(scopeAllows(scope, '/lab/ui')).toBe(false);
    expect(scopeAllows(['/lab'], '/lab/ui')).toBe(true);
    expect(scopeAllows(['/lab'], '/laboratory')).toBe(false);
  });
});

describe('password', () => {
  it('matches only the exact configured password', async () => {
    expect(await checkPassword('correct horse battery', 'correct horse battery')).toBe(true);
    expect(await checkPassword('correct horse batter', 'correct horse battery')).toBe(false);
    expect(await checkPassword('correct horse battery ', 'correct horse battery')).toBe(false);
    expect(await checkPassword('', 'x')).toBe(false);
  });

  it('never matches when no password is configured, or the attempt is not a string', async () => {
    expect(await checkPassword('', '')).toBe(false);
    expect(await checkPassword('anything', undefined)).toBe(false);
    expect(await checkPassword(undefined, 'x')).toBe(false);
    expect(await checkPassword('x'.repeat(2000), 'x'.repeat(2000))).toBe(false);
  });

  it('timingSafeEqual compares every byte', () => {
    expect(timingSafeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3]))).toBe(true);
    expect(timingSafeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4]))).toBe(false);
    expect(timingSafeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2, 3]))).toBe(false);
  });
});

describe('how a session signed in (via)', () => {
  /** A correctly signed token with arbitrary claims: what only a bug on our side could mint. */
  function signed(claims: Record<string, unknown>): string {
    const body = Buffer.from(JSON.stringify(claims)).toString('base64url');
    return `${body}.${createHmac('sha256', SECRET).update(body).digest('base64url')}`;
  }
  const wire = { t: 's', iat: NOW, exp: NOW + DAY, scope: ['/lab'] };

  it('carries via google and password through sign and verify', async () => {
    for (const via of ['google', 'password'] as const) {
      const token = await signSession({ ...owner, via }, SECRET);
      expect(await verifySession(token, SECRET, NOW)).toEqual({
        ok: true,
        claims: { ...owner, via },
      });
    }
  });

  it('a session signed without via verifies with via undefined', async () => {
    const r = await verifySession(await signSession(owner, SECRET), SECRET, NOW);
    expect(r.ok && r.claims.via).toBeUndefined();
  });

  it('any other via is malformed', async () => {
    for (const via of ['x', '', 1, null, ['google']]) {
      expect(await verifySession(signed({ ...wire, via }), SECRET, NOW), String(via)).toEqual({
        ok: false,
        reason: 'malformed',
      });
    }
    expect((await verifySession(signed({ ...wire, via: 'google' }), SECRET, NOW)).ok).toBe(true);
  });
});
