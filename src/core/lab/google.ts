/**
 * "Sign in with Google" for the owner's address only (fix list 5a, ADR-074). Framework-free:
 * the routes in `src/pages/lab/google*` pass the request in and apply the result. OAuth 2.0
 * authorization code flow with PKCE and a nonce, plain `fetch`, no library.
 *
 * The state, nonce and PKCE verifier travel in a short-lived cookie signed with LAB_SECRET, so
 * nothing is stored on the server. The ID token comes straight from Google's token endpoint
 * over TLS, so its claims are read without checking its signature (OpenID Connect Core
 * 3.1.3.7); every claim that matters is still checked.
 */
import type { RateLimiter } from '../contact/rateLimit';
import { LOGIN_ERROR, LOGIN_RATE_ERROR, newSession, type LoginResult } from './access';
import { fromBase64Url, LAB_ROOT, SESSION_MAX_MS, timingSafeEqual, toBase64Url } from './auth';
import { safeNext, type CookieOptions } from './gate';

export const GOOGLE_STATE_COOKIE = 'lab_google';
export const GOOGLE_FAILED_PATH = '/lab/login?google=failed';
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
const STATE_MAX_MS = 10 * 60 * 1000;

const enc = new TextEncoder();
const random = () => toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
const sha256 = async (text: string) =>
  toBase64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text))));
const callbackUrl = (origin: string) => `${origin}${LAB_ROOT}/google/callback`;

interface GoogleSettings {
  email?: string | undefined;
  clientId?: string | undefined;
  clientSecret?: string | undefined;
}

export const googleReady = (g: GoogleSettings): boolean =>
  Boolean(g.email?.trim() && g.clientId?.trim() && g.clientSecret?.trim());

interface State {
  s: string;
  n: string;
  v: string;
  x: string;
  t: number;
}

async function mac(body: string, secret: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`google-state|${body}`)));
}

async function sealState(state: State, secret: string): Promise<string> {
  const body = toBase64Url(enc.encode(JSON.stringify(state)));
  return `${body}.${toBase64Url(await mac(body, secret))}`;
}

async function openState(cookie: string | undefined, secret: string, now: number) {
  const [body, sig, extra] = (cookie ?? '').split('.');
  const given = sig ? fromBase64Url(sig) : null;
  if (!body || !given || extra !== undefined) return null;
  if (!timingSafeEqual(await mac(body, secret), given)) return null;
  try {
    const state = JSON.parse(new TextDecoder().decode(fromBase64Url(body)!)) as State;
    if (!Number.isFinite(state.t) || now - state.t > STATE_MAX_MS || state.t > now + 60_000) {
      return null;
    }
    return state;
  } catch {
    return null;
  }
}

export async function startGoogle(
  input: { next: string | null; origin: string },
  deps: { clientId: string; secret: string; now?: number },
): Promise<{ location: string; cookie: { value: string; options: CookieOptions } }> {
  const now = deps.now ?? Date.now();
  const state: State = { s: random(), n: random(), v: random(), x: safeNext(input.next), t: now };
  const url = new URL(AUTH_URL);
  url.search = new URLSearchParams({
    response_type: 'code',
    client_id: deps.clientId.trim(),
    redirect_uri: callbackUrl(input.origin),
    scope: 'openid email',
    state: state.s,
    nonce: state.n,
    code_challenge: await sha256(state.v),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString();
  const options: CookieOptions = {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: LAB_ROOT,
    maxAge: STATE_MAX_MS / 1000,
  };
  return { location: url.href, cookie: { value: await sealState(state, deps.secret), options } };
}

interface FinishDeps {
  clientId: string;
  clientSecret: string;
  email: string;
  secret: string;
  limiter: RateLimiter;
  fetch?: typeof fetch;
  now?: number;
}

type Exchanged = { claims: Record<string, unknown> } | { reason: string };

/** The ID token's claims, or why there are none (for the log). */
async function exchange(
  code: string,
  verifier: string,
  origin: string,
  deps: FinishDeps,
): Promise<Exchanged> {
  try {
    const res = await (deps.fetch ?? fetch)(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        code_verifier: verifier,
        client_id: deps.clientId,
        client_secret: deps.clientSecret,
        redirect_uri: callbackUrl(origin),
      }).toString(),
    });
    if (!res.ok) return { reason: `token endpoint answered ${res.status}` };
    const { id_token } = (await res.json()) as { id_token?: unknown };
    const payload = typeof id_token === 'string' ? id_token.split('.')[1] : undefined;
    const bytes = payload ? fromBase64Url(payload) : null;
    if (!bytes) return { reason: 'no ID token in the answer' };
    return { claims: JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown> };
  } catch {
    return { reason: 'token endpoint unreachable or answer unreadable' };
  }
}

/** The first claim that fails, by name only, or null when all pass. */
function failedClaim(c: Record<string, unknown>, nonce: string, deps: FinishDeps, now: number) {
  const email = typeof c.email === 'string' ? c.email.trim().toLowerCase() : '';
  if (!ISSUERS.includes(String(c.iss))) return 'issuer';
  if (c.aud !== deps.clientId) return 'audience';
  if (typeof c.exp !== 'number' || c.exp * 1000 <= now) return 'expiry';
  if (c.nonce !== nonce) return 'nonce';
  if (c.email_verified !== true) return 'email not verified';
  if (!email || email !== deps.email.toLowerCase()) return 'email';
  return null;
}

export async function finishGoogle(
  input: { query: URLSearchParams; cookie: string | undefined; origin: string; ip: string },
  given: FinishDeps,
): Promise<LoginResult> {
  // Settings pasted into a dashboard often bring a space or a newline with them.
  const deps = {
    ...given,
    clientId: given.clientId.trim(),
    clientSecret: given.clientSecret.trim(),
    email: given.email.trim(),
  };
  const now = deps.now ?? Date.now();
  const rate = deps.limiter.check(input.ip || 'unknown');
  if (!rate.allowed) {
    const retryAfterSec = Math.ceil(rate.retryAfterMs / 1000);
    return { ok: false, status: 429, error: LOGIN_RATE_ERROR, retryAfterSec };
  }
  const refused = (reason: string): LoginResult => ({
    ok: false,
    status: 401,
    error: LOGIN_ERROR,
    location: GOOGLE_FAILED_PATH,
    reason,
  });
  if (input.query.has('error')) return refused('cancelled at Google');
  const state = await openState(input.cookie, deps.secret, now);
  if (!state) return refused('state cookie missing, expired or tampered');
  const code = input.query.get('code');
  if (!code || input.query.get('state') !== state.s) return refused('state mismatch');
  const got = await exchange(code, state.v, input.origin, deps);
  if ('reason' in got) return refused(got.reason);
  const failed = failedClaim(got.claims, state.n, deps, now);
  if (failed) return refused(`claims: ${failed}`);
  const session = await newSession([LAB_ROOT], now + SESSION_MAX_MS, deps.secret, now, 'google');
  return { ok: true, location: safeNext(state.x), session };
}
