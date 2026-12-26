/** Every public page is crawlable; the private lab and the form API are not (Brief §12, §15). Lab pages also send X-Robots-Tag: noindex. */
import type { APIRoute } from 'astro';

export const prerender = true;

export const GET: APIRoute = ({ site }) =>
  new Response(`User-agent: *
Allow: /
Disallow: /lab
Disallow: /api/

Sitemap: ${new URL('/sitemap-index.xml', site).href}
`);
