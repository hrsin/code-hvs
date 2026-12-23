// POST /lab/theme (ADR-096): saves the site's default time of day. Behind the gate; only a session
// for the whole lab (the owner) may save. Astro's checkOrigin refuses cross-site posts.
import type { APIRoute } from 'astro';
import { LAB_ROOT } from '@core/lab/auth';
import { handleThemeForm } from '@core/settings/theme';
import { settingsStore } from '@ui/lib/analyticsStore';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals, redirect }) => {
  const session = locals.labSession;
  if (!session) return redirect(`${LAB_ROOT}/login`, 303); // the gate already ensures this
  const form = await request.formData().catch(() => null);
  const result = await handleThemeForm(settingsStore(), session.scope, form?.get('theme'));
  if (result.status === 303) return redirect(result.location, 303);
  const text = result.status === 403 ? 'Forbidden' : 'Bad request';
  return new Response(text, { status: result.status });
};
