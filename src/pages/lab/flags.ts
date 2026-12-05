// POST /lab/flags (phase 09 T5, ADR-038): the lab panel's flag toggles. Behind the gate (a
// session whose scope covers /lab/flags, i.e. the owner); Astro's checkOrigin refuses
// cross-site posts. Sets or clears the `lab_flags` cookie, which lives no longer than the
// session, then returns to the panel.
import type { APIRoute } from 'astro';
import {
  applyLabFlagChange,
  LAB_FLAGS_COOKIE,
  parseLabFlags,
  serializeLabFlags,
} from '@core/flags';
import { LAB_ROOT } from '@core/lab/auth';
import { sessionCookieOptions } from '@core/lab/gate';

export const prerender = false;

const BACK = `${LAB_ROOT}#lab-flags`;

export const POST: APIRoute = async ({ request, cookies, locals, redirect }) => {
  const session = locals.labSession;
  if (!session) return redirect(`${LAB_ROOT}/login`, 303); // the gate already ensures this
  const form = await request.formData().catch(() => null);
  const current = parseLabFlags(cookies.get(LAB_FLAGS_COOKIE)?.value);
  const next = applyLabFlagChange(current, form?.get('name'), form?.get('action'));
  if (!next) return new Response('Bad request', { status: 400 });
  const value = serializeLabFlags(next);
  if (value) cookies.set(LAB_FLAGS_COOKIE, value, sessionCookieOptions(session.exp));
  else cookies.delete(LAB_FLAGS_COOKIE, { path: LAB_ROOT });
  return redirect(BACK, 303);
};
