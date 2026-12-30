// The favicon: the H mark, coloured from the tokens (ADR-135).
import type { APIRoute } from 'astro';
import { iconSvg } from '@core/seo/brandIcon';

export const prerender = true;

export const GET: APIRoute = () =>
  new Response(iconSvg(64), { headers: { 'Content-Type': 'image/svg+xml' } });
