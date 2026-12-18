import { describe, expect, it } from 'vitest';
import {
  decide,
  isLabPath,
  isLabPathVariant,
  isOpenLabPath,
  LAB_HEADERS,
  loginRedirect,
  safeNext,
  sessionCookieOptions,
} from '@core/lab/gate';

describe('paths', () => {
  it('knows lab paths and the open ones', () => {
    for (const p of ['/lab', '/lab/', '/lab/ui', '/lab/projects/x'])
      expect(isLabPath(p), p).toBe(true);
    for (const p of ['/', '/laboratory', '/projects', '/Lab']) expect(isLabPath(p), p).toBe(false);
    for (const p of [
      '/lab/login',
      '/lab/login/',
      '/lab/invite',
      '/lab/logout',
      '/lab/google',
      '/lab/google/callback',
    ]) {
      expect(isOpenLabPath(p), p).toBe(true);
    }
    expect(isOpenLabPath('/lab/login/extra')).toBe(false);
    expect(isOpenLabPath('/lab')).toBe(false);
  });

  it('flags casing variants of lab paths (answered 404 by the middleware)', () => {
    for (const p of ['/LAB', '/Lab/', '/LAB/ui', '/lAb/projects/x'])
      expect(isLabPathVariant(p), p).toBe(true);
    for (const p of ['/lab', '/lab/UI', '/', '/Laboratory', '/projects'])
      expect(isLabPathVariant(p), p).toBe(false);
  });
});

describe('safeNext (no open redirect)', () => {
  it.each([
    ['/lab/ui', '/lab/ui'],
    ['/lab/projects/x?tab=2', '/lab/projects/x?tab=2'],
    ['/lab', '/lab'],
    ['/lab/a/../ui', '/lab/ui'],
  ])('keeps %s', (input, out) => expect(safeNext(input)).toBe(out));

  it.each([
    [null],
    [''],
    ['https://evil.example/lab'],
    ['//evil.example/lab'],
    [String.raw`/\evil.example`],
    [String.raw`\\evil.example`],
    [String.raw`/lab\..\..\evil`],
    ['javascript:alert(1)'],
    ['/projects'],
    ['/laboratory'],
    ['/lab/../projects'],
    ['/lab/%2e%2e/projects'],
    ['/lab/%2F%2Fevil'],
    ['/lab/x\n'],
    ['/lab/login'],
    ['/lab/login?next=/lab/ui'],
    ['/lab/invite?token=abc'],
    [`/lab/${'a'.repeat(600)}`],
  ])('falls back to /lab for %j', (input) => expect(safeNext(input)).toBe('/lab'));
});

describe('decide', () => {
  const owner = { scope: ['/lab'] };
  const guest = { scope: ['/lab/projects/foo'] };

  it('open paths pass without a session', () => {
    expect(decide('/lab/login', '', null)).toEqual({ allow: true });
    expect(decide('/lab/invite', '?token=x', null)).toEqual({ allow: true });
  });

  it('no session → login with next', () => {
    expect(decide('/lab/ui', '', null)).toEqual({
      allow: false,
      location: '/lab/login?next=%2Flab%2Fui',
    });
    expect(decide('/lab', '', null)).toEqual({ allow: false, location: '/lab/login' });
  });

  it('a session passes inside its scope only', () => {
    expect(decide('/lab/ui', '', owner)).toEqual({ allow: true });
    expect(decide('/lab/projects/foo', '', guest)).toEqual({ allow: true });
    expect(decide('/lab/projects/foo/demo', '', guest)).toEqual({ allow: true });
    expect(decide('/lab/projects/foobar', '', guest).allow).toBe(false);
    expect(decide('/lab/ui', '', guest).allow).toBe(false);
    expect(decide('/lab', '', guest).allow).toBe(false);
  });

  it('encoded dots or slashes never pass a scope', () => {
    expect(decide('/lab/projects/foo/%2e%2e/bar', '', guest)).toEqual({
      allow: false,
      location: '/lab/login',
    });
    expect(decide('/lab/projects/foo%2F..%2Fbar', '', owner).allow).toBe(false);
  });

  it('loginRedirect drops a next that is not safe', () => {
    expect(loginRedirect('/lab/ui', '?a=1')).toBe('/lab/login?next=%2Flab%2Fui%3Fa%3D1');
    expect(loginRedirect('/lab/login', '')).toBe('/lab/login');
  });
});

describe('cookie and headers', () => {
  it('session cookie is httpOnly, Secure, Lax, /lab, at most 7 days', () => {
    const now = 1_000_000;
    expect(sessionCookieOptions(now + 3600_000, now)).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/lab',
      maxAge: 3600,
    });
    expect(sessionCookieOptions(now + 30 * 86_400_000, now).maxAge).toBe(7 * 86_400);
    expect(sessionCookieOptions(now - 1, now).maxAge).toBe(0);
  });

  it('every lab response is noindex, private no-store, no-referrer', () => {
    expect(LAB_HEADERS).toEqual({
      'X-Robots-Tag': 'noindex, nofollow',
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
    });
  });
});
