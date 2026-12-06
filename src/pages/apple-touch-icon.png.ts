// iOS home-screen icon: opaque square, iOS rounds the corners itself (ADR-046).
import type { APIRoute } from 'astro';
import { APPLE_TOUCH_SIZE } from '@core/seo/brandIcon';
import { renderIconPng } from '@ui/lib/og';

export const prerender = true;

export const GET: APIRoute = async () =>
  new Response(new Uint8Array(await renderIconPng(APPLE_TOUCH_SIZE, 'full')), {
    headers: { 'Content-Type': 'image/png' },
  });
