/**
 * Lab gate crypto (Brief §12, ADR-034): signed session cookies, signed invite links and the
 * password check. Web Crypto only, framework-free; secrets are passed in, never read here.
 *
 * Token = `base64url(JSON claims) "." base64url(HMAC-SHA256(secret, first part))`. The claims
 * carry a type (`s` session / `i` invite) so one can never stand in for the other, an expiry,
 * and a scope: path prefixes under `/lab` the bearer may open. Verification checks the MAC with
 * `crypto.subtle.verify` (constant time) before it parses anything, then the type, the times
 * and the scope shape. Failures say why for tests and logs; the routes answer generically.
 */

export const LAB_ROOT = '/lab';
export const SESSION_MAX_MS = 7 * 24 * 60 * 60 * 1000;
export const INVITE_MAX_MS = 30 * 24 * 60 * 60 * 1000;
/** Shorter secrets are refused: the HMAC is only as strong as its key. */
export const MIN_SECRET_LENGTH = 32;
/** Tolerated clock difference between the signer and this server. */
const SKEW_MS = 60 * 1000;

export type Scope = readonly string[];

export interface SessionClaims {
  /** Issued at, ms since epoch. */
  iat: number;
  /** Expires at, ms since epoch (at most 7 days after `iat`). */
  exp: number;
  /** Path prefixes this session may open; the owner's is `['/lab']`. */
  scope: Scope;
  /** How the owner signed in; absent on invite sessions and on sessions from before this field. */
  via?: SignInMethod;
}

export type SignInMethod = 'password' | 'google';
const isSignInMethod = (v: unknown): v is SignInMethod => v === 'password' || v === 'google';

export interface InviteClaims {
  exp: number;
  scope: Scope;
  /** Issued at; defaults to now when signing. */
  iat?: number;
}

export type VerifyFailure =
  'malformed' | 'signature' | 'type' | 'expired' | 'not-yet-valid' | 'too-long' | 'scope';

export type Verified<T> = { ok: true; claims: T } | { ok: false; reason: VerifyFailure };

type TokenType = 's' | 'i';
interface WireClaims {
  t: TokenType;
  iat: number;
  exp: number;
  scope: string[];
  via?: SignInMethod;
}

const enc = new TextEncoder();

export function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null;
  try {
    const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

function assertSecret(secret: string): void {
  if (typeof secret !== 'string' || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`LAB_SECRET must be at least ${MIN_SECRET_LENGTH} characters`);
  }
}

const keys = new Map<string, Promise<CryptoKey>>();
function hmacKey(secret: string): Promise<CryptoKey> {
  let key = keys.get(secret);
  if (!key) {
    key = crypto.subtle.importKey(
      'raw',
      enc.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign', 'verify'],
    );
    // Bounded: one secret in practice, two while rotating; never grows with requests.
    if (keys.size > 4) keys.clear();
    keys.set(secret, key);
  }
  return key;
}

/**
 * A scope entry is a normalised path prefix under `/lab`: no dot segments, no doubled or
 * trailing slashes, no query or encoded characters. Anything else is refused when signing and
 * makes a token invalid when verifying.
 */
export function isScopePath(path: unknown): path is string {
  return (
    typeof path === 'string' &&
    (path === LAB_ROOT || path.startsWith(`${LAB_ROOT}/`)) &&
    /^\/[a-z0-9/_-]+$/i.test(path) &&
    !path.includes('//') &&
    !path.endsWith('/')
  );
}

/** Whether `pathname` is one of the scope's prefixes or below one (segment-wise). */
export function scopeAllows(scope: Scope, pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return scope.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

async function sign(claims: WireClaims, secret: string): Promise<string> {
  assertSecret(secret);
  const body = toBase64Url(enc.encode(JSON.stringify(claims)));
  const mac = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(body));
  return `${body}.${toBase64Url(new Uint8Array(mac))}`;
}

async function verify(
  token: unknown,
  type: TokenType,
  maxMs: number,
  secret: string,
  now: number,
): Promise<Verified<WireClaims>> {
  assertSecret(secret);
  if (typeof token !== 'string' || token.length > 4096) return { ok: false, reason: 'malformed' };
  const parts = token.split('.');
  if (parts.length !== 2) return { ok: false, reason: 'malformed' };
  const [body, sig] = parts as [string, string];
  const mac = fromBase64Url(sig);
  // Canonical encoding only, so one MAC has exactly one spelling.
  if (!body || !mac || toBase64Url(mac) !== sig) return { ok: false, reason: 'malformed' };
  const good = await crypto.subtle.verify('HMAC', await hmacKey(secret), mac, enc.encode(body));
  if (!good) return { ok: false, reason: 'signature' };

  // Signed by us from here on; still check the shape rather than trust it.
  let claims: unknown;
  try {
    claims = JSON.parse(new TextDecoder().decode(fromBase64Url(body)!));
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  const c = claims as Partial<WireClaims>;
  if (
    typeof c !== 'object' ||
    c === null ||
    !Number.isFinite(c.iat) ||
    !Number.isFinite(c.exp) ||
    !Array.isArray(c.scope)
  ) {
    return { ok: false, reason: 'malformed' };
  }
  // Absent is fine (older tokens, invites); a present value must be one we issue.
  if ('via' in c && !isSignInMethod(c.via)) return { ok: false, reason: 'malformed' };
  if (c.t !== type) return { ok: false, reason: 'type' };
  const { iat, exp } = c as WireClaims;
  if (exp <= now) return { ok: false, reason: 'expired' };
  if (iat > now + SKEW_MS) return { ok: false, reason: 'not-yet-valid' };
  if (exp - iat > maxMs) return { ok: false, reason: 'too-long' };
  if (c.scope.length === 0 || !c.scope.every(isScopePath)) return { ok: false, reason: 'scope' };
  return { ok: true, claims: c as WireClaims };
}

function checkClaims(iat: number, exp: number, scope: Scope, maxMs: number): string[] {
  if (!Number.isFinite(iat) || !Number.isFinite(exp) || exp <= iat) {
    throw new Error('exp must be after iat');
  }
  if (exp - iat > maxMs) throw new Error(`lifetime is longer than ${maxMs} ms`);
  if (scope.length === 0 || !scope.every(isScopePath)) {
    throw new Error(`scope must be non-empty paths under ${LAB_ROOT}: ${JSON.stringify(scope)}`);
  }
  return [...scope];
}

export async function signSession(claims: SessionClaims, secret: string): Promise<string> {
  const scope = checkClaims(claims.iat, claims.exp, claims.scope, SESSION_MAX_MS);
  const wire: WireClaims = { t: 's', iat: claims.iat, exp: claims.exp, scope };
  if (claims.via !== undefined) {
    if (!isSignInMethod(claims.via))
      throw new Error(`unknown sign-in method: ${String(claims.via)}`);
    wire.via = claims.via;
  }
  return sign(wire, secret);
}

export async function verifySession(
  token: unknown,
  secret: string,
  now = Date.now(),
): Promise<Verified<SessionClaims>> {
  const r = await verify(token, 's', SESSION_MAX_MS, secret, now);
  if (!r.ok) return r;
  const { iat, exp, scope, via } = r.claims;
  return { ok: true, claims: via ? { iat, exp, scope, via } : { iat, exp, scope } };
}

export async function signInvite(
  claims: InviteClaims,
  secret: string,
  now = Date.now(),
): Promise<string> {
  const iat = claims.iat ?? now;
  const scope = checkClaims(iat, claims.exp, claims.scope, INVITE_MAX_MS);
  return sign({ t: 'i', iat, exp: claims.exp, scope }, secret);
}

export async function verifyInvite(
  token: unknown,
  secret: string,
  now = Date.now(),
): Promise<Verified<Required<InviteClaims>>> {
  const r = await verify(token, 'i', INVITE_MAX_MS, secret, now);
  return r.ok
    ? { ok: true, claims: { iat: r.claims.iat, exp: r.claims.exp, scope: r.claims.scope } }
    : r;
}

/** Constant-time equality of two byte strings of the same length. */
export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}

/**
 * The password check. Both sides are hashed first, so the comparison always runs over 32 bytes
 * and neither the length nor a matching prefix of the real password shows in the timing.
 * An unset or empty configured password never matches.
 */
export async function checkPassword(
  attempt: unknown,
  expected: string | undefined,
): Promise<boolean> {
  if (!expected || typeof attempt !== 'string' || attempt.length > 1024) return false;
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(attempt)),
    crypto.subtle.digest('SHA-256', enc.encode(expected)),
  ]);
  return timingSafeEqual(new Uint8Array(a), new Uint8Array(b));
}
