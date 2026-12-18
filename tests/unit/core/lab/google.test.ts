// @vitest-environment node
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createRateLimiter } from '@core/contact/rateLimit';
import { LOGIN_ERROR, LOGIN_RATE_LIMIT } from '@core/lab/access';
import { verifySession } from '@core/lab/auth';
import { finishGoogle, GOOGLE_FAILED_PATH, googleReady, startGoogle } from '@core/lab/google';

const SECRET = 'unit-test-lab-secret-0123456789-abcdef';
const NOW = 1_800_000_000_000;
const ORIGIN = 'https://lab.example';
const CLIENT = { clientId: 'cid.apps.googleusercontent.com', clientSecret: 'csecret' };
const EMAIL = 'owner@gmail.com';

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const idToken = (claims: Record<string, unknown>) => `${b64({ alg: 'RS256' })}.${b64(claims)}.sig`;

/** Starts a sign-in and returns what Google would hand back, plus a fake token endpoint. */
async function round(
  claims: (nonce: string) => Record<string, unknown> = (nonce) => ({
    iss: 'https://accounts.google.com',
    aud: CLIENT.clientId,
    exp: NOW / 1000 + 3600,
    nonce,
    email: 'Owner@Gmail.com',
    email_verified: true,
  }),
  tokenStatus = 200,
) {
  const start = await startGoogle(
    { next: '/lab/ui', origin: ORIGIN },
    { ...CLIENT, secret: SECRET, now: NOW },
  );
  const auth = new URL(start.location);
  const calls: { url: string; body: URLSearchParams }[] = [];
  const fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: new URLSearchParams(String(init.body)) });
    const token = idToken(claims(auth.searchParams.get('nonce')!));
    return new Response(JSON.stringify({ id_token: token }), { status: tokenStatus });
  }) as unknown as typeof globalThis.fetch;
  const query = new URLSearchParams({ code: 'the-code', state: auth.searchParams.get('state')! });
  const deps = (over = {}) => ({
    ...CLIENT,
    email: EMAIL,
    secret: SECRET,
    limiter: createRateLimiter({ ...LOGIN_RATE_LIMIT, now: () => NOW }),
    fetch,
    now: NOW,
    ...over,
  });
  return { start, auth, calls, query, deps, cookie: start.cookie.value };
}

/** Every refusal looks the same to the visitor; `reason` (for the log) varies. */
const refused = expect.objectContaining({
  ok: false,
  status: 401,
  error: LOGIN_ERROR,
  location: GOOGLE_FAILED_PATH,
});

describe('Google sign-in', () => {
  it('sends the owner to Google with state, nonce and PKCE, and remembers them for 10 minutes', async () => {
    const { auth, start } = await round();
    expect(auth.origin + auth.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    const q = Object.fromEntries(auth.searchParams);
    expect(q).toMatchObject({
      response_type: 'code',
      scope: 'openid email',
      client_id: CLIENT.clientId,
      redirect_uri: `${ORIGIN}/lab/google/callback`,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });
    expect(q.state).toMatch(/^[\w-]{43}$/);
    expect(q.nonce).toMatch(/^[\w-]{43}$/);
    expect(q.code_challenge).toMatch(/^[\w-]{43}$/);
    expect(start.cookie.options).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/lab',
      maxAge: 600,
    });
  });

  it('lets the owner in for 7 days, and swaps the code with the PKCE verifier', async () => {
    const { auth, calls, query, deps, cookie } = await round();
    const r = await finishGoogle({ query, cookie, origin: ORIGIN, ip: 'a' }, deps());
    expect(r.ok && r.location).toBe('/lab/ui');
    const v = r.ok ? await verifySession(r.session.token, SECRET, NOW) : null;
    expect(v?.ok && v.claims.scope).toEqual(['/lab']);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe('https://oauth2.googleapis.com/token');
    const body = Object.fromEntries(calls[0]!.body);
    expect(body).toMatchObject({
      grant_type: 'authorization_code',
      code: 'the-code',
      client_id: CLIENT.clientId,
      client_secret: CLIENT.clientSecret,
      redirect_uri: `${ORIGIN}/lab/google/callback`,
    });
    const challenge = createHash('sha256').update(body.code_verifier!).digest('base64url');
    expect(challenge).toBe(auth.searchParams.get('code_challenge'));
  });

  it('refuses a cancel, a lost, tampered or old cookie, and a wrong state', async () => {
    const { query, deps, cookie } = await round();
    const cases: [URLSearchParams, string | undefined, number][] = [
      [new URLSearchParams({ error: 'access_denied' }), cookie, NOW],
      [query, undefined, NOW],
      [query, `${cookie.slice(0, -2)}xx`, NOW],
      [query, cookie, NOW + 601_000],
      [new URLSearchParams({ code: 'the-code', state: 'another' }), cookie, NOW],
    ];
    for (const [q, c, now] of cases) {
      const r = await finishGoogle(
        { query: q, cookie: c, origin: ORIGIN, ip: `c${now}${c}` },
        deps({ now }),
      );
      expect(r).toEqual(refused);
    }
  });

  it('refuses when Google answers badly or the network fails', async () => {
    const bad = await round(undefined, 400);
    expect(
      await finishGoogle(
        { query: bad.query, cookie: bad.cookie, origin: ORIGIN, ip: 'b' },
        bad.deps(),
      ),
    ).toEqual(refused);
    const down = await round();
    const fetch = (async () => {
      throw new Error('offline');
    }) as unknown as typeof globalThis.fetch;
    expect(
      await finishGoogle(
        { query: down.query, cookie: down.cookie, origin: ORIGIN, ip: 'b' },
        down.deps({ fetch }),
      ),
    ).toEqual(refused);
  });

  it.each([
    ['another client', { aud: 'other.apps.googleusercontent.com' }],
    ['another issuer', { iss: 'https://evil.example' }],
    ['an expired token', { exp: NOW / 1000 - 1 }],
    ['another nonce', { nonce: 'replayed' }],
    ['an unverified email', { email_verified: false }],
    ['another address', { email: 'someone@gmail.com' }],
  ])('refuses %s', async (_name, change) => {
    const { query, deps, cookie } = await round((nonce) => ({
      iss: 'accounts.google.com',
      aud: CLIENT.clientId,
      exp: NOW / 1000 + 3600,
      nonce,
      email: EMAIL,
      email_verified: true,
      ...change,
    }));
    expect(await finishGoogle({ query, cookie, origin: ORIGIN, ip: 'd' }, deps())).toEqual(refused);
  });

  it('counts against the login limit: the 6th try in 15 minutes gets 429', async () => {
    const { query, deps, cookie } = await round();
    const d = deps();
    for (let i = 0; i < 5; i++) {
      await finishGoogle(
        { query: new URLSearchParams({ error: 'x' }), cookie, origin: ORIGIN, ip: 'e' },
        d,
      );
    }
    expect(await finishGoogle({ query, cookie, origin: ORIGIN, ip: 'e' }, d)).toMatchObject({
      ok: false,
      status: 429,
    });
  });

  it('says why it refused, for the logs only, with no values', async () => {
    const { query, deps, cookie } = await round();
    const why = async (q: URLSearchParams, c: string | undefined, over = {}) => {
      const r = await finishGoogle(
        { query: q, cookie: c, origin: ORIGIN, ip: `w${Math.random()}` },
        deps(over),
      );
      return r.ok ? null : r.reason;
    };
    expect(await why(new URLSearchParams({ error: 'access_denied' }), cookie)).toBe(
      'cancelled at Google',
    );
    expect(await why(query, undefined)).toBe('state cookie missing, expired or tampered');
    expect(await why(new URLSearchParams({ code: 'c', state: 'other' }), cookie)).toBe(
      'state mismatch',
    );
    expect(await why(query, cookie, { email: 'someone@gmail.com' })).toBe('claims: email');
    const bad = await round(undefined, 401);
    const r = await finishGoogle(
      { query: bad.query, cookie: bad.cookie, origin: ORIGIN, ip: 'z' },
      bad.deps(),
    );
    expect(!r.ok && r.reason).toBe('token endpoint answered 401');
    expect(JSON.stringify(r)).not.toMatch(/csecret|the-code|gmail/);
  });

  it('ignores spaces and newlines pasted around the Google settings', async () => {
    const start = await startGoogle(
      { next: null, origin: ORIGIN },
      { clientId: ` ${CLIENT.clientId}\n`, secret: SECRET, now: NOW },
    );
    expect(new URL(start.location).searchParams.get('client_id')).toBe(CLIENT.clientId);
    const { query, deps, cookie, calls } = await round();
    const r = await finishGoogle(
      { query, cookie, origin: ORIGIN, ip: 's' },
      deps({
        clientId: `${CLIENT.clientId}\n`,
        clientSecret: ` ${CLIENT.clientSecret} `,
        email: ` ${EMAIL}\n`,
      }),
    );
    expect(r.ok).toBe(true);
    expect(calls[0]!.body.get('client_secret')).toBe(CLIENT.clientSecret);
    expect(calls[0]!.body.get('client_id')).toBe(CLIENT.clientId);
  });

  it('is ready only with all three settings', () => {
    expect(googleReady({ email: EMAIL, ...CLIENT })).toBe(true);
    expect(googleReady({ email: EMAIL, clientId: CLIENT.clientId, clientSecret: ' ' })).toBe(false);
    expect(googleReady({ ...CLIENT })).toBe(false);
  });
});
