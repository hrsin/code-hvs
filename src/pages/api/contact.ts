// POST /api/contact (phase 08 T6): on demand (Vercel function). Gathers inputs and env for the
// framework-free handler in core/contact; see ADR-030 / ADR-031.
import type { APIRoute } from 'astro';
import { getSecret } from 'astro:env/server';
import { createConsoleProvider } from '@core/contact/console';
import { handleContact } from '@core/contact/handler';
import { chooseProvider, type ContactProvider } from '@core/contact/provider';
import { CONTACT_RATE_LIMIT, createRateLimiter } from '@core/contact/rateLimit';
import { createResendProvider } from '@core/contact/resend';
import { site } from '@ui/lib/content';

export const prerender = false;

// One per function instance (warm invocations share it; see the limiter's note on scale).
const limiter = createRateLimiter(CONTACT_RATE_LIMIT);

function provider(): ContactProvider | null {
  const choice = chooseProvider({
    apiKey: getSecret('RESEND_API_KEY'),
    to: getSecret('CONTACT_TO_EMAIL'),
    from: getSecret('CONTACT_FROM_EMAIL'),
    force: getSecret('CONTACT_PROVIDER'),
    dev: import.meta.env.DEV,
  });
  if (choice.kind === 'resend') return createResendProvider(choice);
  if (choice.kind === 'console') return createConsoleProvider();
  return null;
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const result = await handleContact(() => request.json(), clientAddress || 'unknown', {
    limiter,
    provider: provider(),
    email: site.profile.email,
    log: (line) => console.warn(line),
  });
  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...result.headers,
    },
  });
};
