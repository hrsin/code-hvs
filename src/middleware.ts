/**
 * The lab gate (Brief §12, ADR-035). Astro adapter only: the rules live in `@core/lab/gate`
 * and the crypto in `@core/lab/auth`.
 * - Non-lab paths pass untouched (and prerendered pages never reach the lab branch).
 * - `/lab/**` needs a verified `lab_session` whose scope covers the path, except the login,
 *   invite and logout routes; anything else is redirected to `/lab/login?next=…`.
 * - Casing variants (`/LAB/ui`) answer 404, in case a host routes case-insensitively.
 * - Every lab response gets noindex, `private, no-store` and `no-referrer`.
 * - Fails closed: without `LAB_SECRET` the lab answers 503, and a lab page built as static
 *   HTML stops the build.
 */
import { defineMiddleware } from 'astro:middleware';
import { MIN_SECRET_LENGTH, verifySession } from '@core/lab/auth';
import { decide, isLabPath, isLabPathVariant, LAB_HEADERS, SESSION_COOKIE } from '@core/lab/gate';
import { createFlagReader, LAB_FLAGS_COOKIE, parseLabFlags, withLabOverrides } from '@core/flags';
import { buildFlags } from '@ui/lib/flags';
import { privateSettings } from '@ui/lib/private';

/**
 * Set the lab headers in place: Astro attaches `context.cookies` to the response object it
 * gets back, so a copy would drop them. Only immutable headers (`Response.redirect`, fetched
 * responses) force a copy.
 */
function withLabHeaders(response: Response): Response {
  try {
    for (const [k, v] of Object.entries(LAB_HEADERS)) response.headers.set(k, v);
    return response;
  } catch {
    const copy = new Response(response.body, response);
    for (const [k, v] of Object.entries(LAB_HEADERS)) copy.headers.set(k, v);
    return copy;
  }
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname, search } = context.url;
  // Defence in depth (T9 review): a casing variant of a lab path never reaches a lab page.
  if (isLabPathVariant(pathname)) {
    return withLabHeaders(new Response('Not found', { status: 404 }));
  }
  if (!isLabPath(pathname)) return next();
  if (context.isPrerendered) {
    throw new Error(
      `${pathname} is a lab page but is prerendered: add \`export const prerender = false\`.`,
    );
  }

  const { secret } = privateSettings().lab;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    console.error('[lab] LAB_SECRET is missing or too short: the lab is closed.');
    return withLabHeaders(new Response('Lab unavailable', { status: 503 }));
  }

  const token = context.cookies.get(SESSION_COOKIE)?.value;
  const verified = token ? await verifySession(token, secret) : null;
  const session = verified?.ok ? verified.claims : null;
  context.locals.labSession = session;
  // The owner's flag preview (ADR-038): honoured only with a verified session.
  if (session) {
    const lab = parseLabFlags(context.cookies.get(LAB_FLAGS_COOKIE)?.value);
    if (Object.keys(lab).length > 0) {
      context.locals.flags = createFlagReader(withLabOverrides(buildFlags.resolved, lab));
    }
  }

  const decision = decide(pathname, search, session);
  if (!decision.allow) {
    // A cookie that failed verification is cleared so the browser stops sending it.
    if (token && !session) context.cookies.delete(SESSION_COOKIE, { path: '/lab' });
    return withLabHeaders(context.redirect(decision.location, 302));
  }
  return withLabHeaders(await next());
});
