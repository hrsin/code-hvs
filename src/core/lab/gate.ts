/**
 * The lab gate's rules (Brief §12, ADR-035), framework-free: which paths are lab paths, which
 * are open without a session, the `next` redirect check, the cookie attributes and the headers
 * every lab response carries. `src/middleware.ts` only wires these to Astro.
 */
import { LAB_ROOT, scopeAllows, SESSION_MAX_MS, type Scope } from './auth';

export const SESSION_COOKIE = 'lab_session';
export const LOGIN_PATH = `${LAB_ROOT}/login`;
export const INVITE_PATH = `${LAB_ROOT}/invite`;
export const LOGOUT_PATH = `${LAB_ROOT}/logout`;
/** Google sign-in (fix list 5a): the start and Google's way back. */
export const GOOGLE_PATH = `${LAB_ROOT}/google`;
export const GOOGLE_CALLBACK_PATH = `${GOOGLE_PATH}/callback`;

/** Reachable without a session: the ways in and out. */
export const OPEN_LAB_PATHS: readonly string[] = [
  LOGIN_PATH,
  INVITE_PATH,
  LOGOUT_PATH,
  GOOGLE_PATH,
  GOOGLE_CALLBACK_PATH,
];

/** Every lab response: never indexed, never cached by a shared cache, never leaks a Referer. */
export const LAB_HEADERS: Readonly<Record<string, string>> = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
};

const trimSlash = (p: string) => (p.length > 1 ? p.replace(/\/+$/, '') : p);

/** `/lab` and everything below it (not `/laboratory`). Case-sensitive, like the routes. */
export function isLabPath(pathname: string): boolean {
  const p = trimSlash(pathname);
  return p === LAB_ROOT || p.startsWith(`${LAB_ROOT}/`);
}

/**
 * `/LAB/ui`, `/Lab` and the like: not a lab path (routes are case-sensitive), but a host whose
 * routing ignores case could still hand it to a lab page. The middleware answers these with a
 * 404 so no casing variant ever renders lab content, whatever the platform's routing does.
 */
export function isLabPathVariant(pathname: string): boolean {
  return !isLabPath(pathname) && isLabPath(pathname.toLowerCase());
}

export function isOpenLabPath(pathname: string): boolean {
  return OPEN_LAB_PATHS.includes(trimSlash(pathname));
}

/** Backslashes (some browsers read them as slashes) and control characters. */
function hasUnsafeChars(text: string): boolean {
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (ch === '\\' || code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

/**
 * A post-login destination, or `/lab` when it is not a plain same-site lab path. Refuses
 * absolute and protocol-relative URLs, backslashes, control characters, encoded slashes or
 * dots, and anything that resolves outside `/lab` (the URL parser normalises `..` first).
 */
export function safeNext(next: string | null | undefined): string {
  const fallback = LAB_ROOT;
  if (!next || next.length > 512) return fallback;
  if (!next.startsWith('/') || next.startsWith('//')) return fallback;
  if (hasUnsafeChars(next) || /%(2f|5c|2e|00)/i.test(next)) return fallback;
  let url: URL;
  try {
    url = new URL(next, 'https://lab.invalid');
  } catch {
    return fallback;
  }
  if (url.origin !== 'https://lab.invalid') return fallback;
  if (!isLabPath(url.pathname) || isOpenLabPath(url.pathname)) return fallback;
  return `${url.pathname}${url.search}`;
}

/** Where to send someone who may not open `pathname`. */
export function loginRedirect(pathname: string, search = ''): string {
  const next = safeNext(`${pathname}${search}`);
  return next === LAB_ROOT ? LOGIN_PATH : `${LOGIN_PATH}?next=${encodeURIComponent(next)}`;
}

export type GateDecision = { allow: true } | { allow: false; location: string };

/**
 * The decision for one request: open paths pass; otherwise a verified session whose scope
 * covers the path passes; everything else goes to the login page.
 */
export function decide(
  pathname: string,
  search: string,
  session: { scope: Scope } | null,
): GateDecision {
  if (isOpenLabPath(pathname)) return { allow: true };
  // Encoded dots or slashes could decode into a path outside a scoped invite's prefix.
  if (/%(2e|2f|5c)/i.test(pathname)) return { allow: false, location: LOGIN_PATH };
  if (session && scopeAllows(session.scope, pathname)) return { allow: true };
  return { allow: false, location: loginRedirect(pathname, search) };
}

export interface CookieOptions {
  httpOnly: true;
  secure: true;
  sameSite: 'lax';
  path: string;
  maxAge: number;
}

/** `lab_session` attributes; max-age (seconds) is capped at the session lifetime. */
export function sessionCookieOptions(expiresAt: number, now = Date.now()): CookieOptions {
  const seconds = Math.floor(Math.min(expiresAt - now, SESSION_MAX_MS) / 1000);
  return {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: LAB_ROOT,
    maxAge: Math.max(0, seconds),
  };
}
