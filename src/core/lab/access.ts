/**
 * The lab's ways in and out (Brief §12, ADR-036), framework-free: the password login and invite
 * redemption. Each returns what the route should do (status, redirect, cookie to set); the Astro
 * routes in `src/pages/lab/` only read the request and apply the result.
 */
import {
  checkPassword,
  LAB_ROOT,
  SESSION_MAX_MS,
  signSession,
  verifyInvite,
  type SignInMethod,
} from './auth';
import type { RateLimiter } from '../contact/rateLimit';
import { isPasswordHash, verifyPasswordHash } from './passwordHash';
import { LOGIN_PATH, safeNext, sessionCookieOptions, type CookieOptions } from './gate';

/** 5 attempts per 15 minutes per client, successful or not (the limiter counts every try). */
export const LOGIN_RATE_LIMIT = { limit: 5, windowMs: 15 * 60_000 } as const;

/** One message for every wrong attempt: never says which part was wrong or why. */
export const LOGIN_ERROR = 'Access denied.';
export const LOGIN_RATE_ERROR = 'Too many attempts. Try again later.';
export const LOGIN_UNAVAILABLE = 'The lab is unavailable.';
export const INVITE_ERROR = 'That invite link is invalid or has expired.';
/** `/lab/login?invite=invalid`: where a bad invite lands (no token, no reason). */
export const INVITE_FAILED_PATH = `${LOGIN_PATH}?invite=invalid`;

export interface NewSession {
  token: string;
  options: CookieOptions;
}

export type LoginResult =
  | { ok: true; location: string; session: NewSession }
  | {
      ok: false;
      status: 401 | 429 | 503;
      error: string;
      retryAfterSec?: number;
      /** Where to send the browser instead of showing the form (Google sign-in). */
      location?: string;
      /** Why, for the server log only: never shown, and never a value (Google sign-in). */
      reason?: string;
    };

export interface LoginInput {
  /** The user ID box; ignored until `user` and `passwordHash` are set. */
  user?: unknown;
  password: unknown;
  next: unknown;
  /** Rate-limit key: the client address. */
  ip: string;
}

export interface LoginDeps {
  limiter: RateLimiter;
  secret: string | undefined;
  /** The old shared password (ADR-036): used only while `user` or `passwordHash` is unset. */
  password?: string | undefined;
  /** The owner's user ID and password hash (fix list 5a, ADR-074). */
  user?: string | undefined;
  passwordHash?: string | undefined;
  now?: number;
}

/** A signed session and its cookie; also used by the Google sign-in. */
export async function newSession(
  scope: readonly string[],
  exp: number,
  secret: string,
  now: number,
  via?: SignInMethod,
) {
  const token = await signSession({ iat: now, exp, scope, ...(via ? { via } : {}) }, secret);
  return { token, options: sessionCookieOptions(exp, now) };
}

const userId = (value: unknown) => (typeof value === 'string' ? value.trim().toLowerCase() : '');
/** A hash pasted into a settings page may bring quotes or a newline with it. */
const cleanHash = (hash: string) => hash.trim().replace(/^(['"])(.*)\1$/, '$2');

/**
 * true or false for the attempt; null when the lab can't check it (nothing set, or a hash that
 * isn't one). Both parts are always checked, so a wrong user ID takes as long as a
 * wrong password. A broken hash closes the lab; it never falls back to the old password.
 */
async function checkCredentials(input: LoginInput, deps: LoginDeps): Promise<boolean | null> {
  if (deps.user?.trim() && deps.passwordHash?.trim()) {
    const hash = cleanHash(deps.passwordHash);
    if (!isPasswordHash(hash)) return null;
    const [password, user] = await Promise.all([
      verifyPasswordHash(input.password, hash),
      checkPassword(userId(input.user) || '\0', userId(deps.user)),
    ]);
    return password && user;
  }
  if (!deps.password) return null;
  return checkPassword(input.password, deps.password);
}

/** Owner login: user ID and password (or, until those are set, the shared password) open all of `/lab` for at most 7 days. */
export async function login(input: LoginInput, deps: LoginDeps): Promise<LoginResult> {
  const now = deps.now ?? Date.now();
  const rate = deps.limiter.check(input.ip || 'unknown');
  if (!rate.allowed) {
    const retryAfterSec = Math.ceil(rate.retryAfterMs / 1000);
    return { ok: false, status: 429, error: LOGIN_RATE_ERROR, retryAfterSec };
  }
  const allowed = deps.secret ? await checkCredentials(input, deps) : null;
  if (allowed === null || !deps.secret) return { ok: false, status: 503, error: LOGIN_UNAVAILABLE };
  if (!allowed) return { ok: false, status: 401, error: LOGIN_ERROR };
  const session = await newSession([LAB_ROOT], now + SESSION_MAX_MS, deps.secret, now, 'password');
  const next = typeof input.next === 'string' ? input.next : null;
  return { ok: true, location: safeNext(next), session };
}

export type InviteResult =
  { ok: true; location: string; session: NewSession } | { ok: false; location: string };

/**
 * An invite becomes a session with the invite's scope, ending when the invite does (or after
 * 7 days, whichever is first). The redirect goes to the first scoped path, so the token leaves
 * the address bar and history at once.
 */
export async function redeemInvite(
  token: string | null,
  secret: string | undefined,
  now = Date.now(),
): Promise<InviteResult> {
  if (!token || !secret) return { ok: false, location: INVITE_FAILED_PATH };
  const verified = await verifyInvite(token, secret, now);
  if (!verified.ok) return { ok: false, location: INVITE_FAILED_PATH };
  const { scope, exp } = verified.claims;
  const session = await newSession(scope, Math.min(exp, now + SESSION_MAX_MS), secret, now);
  return { ok: true, location: scope[0]!, session };
}
