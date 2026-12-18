// POST /api/collect (ADR-075): analytics events from the site's own pages. The rules live in
// core/analytics/collect; this reads the request. The browser never waits on the answer.
import type { APIRoute } from 'astro';
import { ANALYTICS_RATE_LIMIT, handleCollect } from '@core/analytics/collect';
import { createRateLimiter } from '@core/contact/rateLimit';
import { analyticsStore } from '@ui/lib/analyticsStore';

export const prerender = false;

const limiter = createRateLimiter(ANALYTICS_RATE_LIMIT);

export const POST: APIRoute = async ({ request, clientAddress, url }) => {
  let status = 204;
  try {
    const text = await request.text();
    let body: unknown = null;
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
    ({ status } = await handleCollect(
      {
        body,
        bytes: new TextEncoder().encode(text).length,
        ip: clientAddress || 'unknown',
        userAgent: request.headers.get('user-agent') ?? '',
        country: request.headers.get('x-vercel-ip-country'),
        host: url.host,
      },
      { store: analyticsStore(), limiter, now: Date.now() },
    ));
  } catch (error) {
    // Analytics must never break a page; log the kind of failure, not the data.
    console.warn(`[analytics] collect failed: ${(error as Error).name}`);
  }
  return new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
};
