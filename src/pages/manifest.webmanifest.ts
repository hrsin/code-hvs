// Web app manifest: name, tagline, theme colour and icons from content + tokens (ADR-046).
import type { APIRoute } from 'astro';
import { webManifest } from '@core/seo/brandIcon';
import { homeTitle } from '@core/seo/meta';
import { site } from '@ui/lib/content';

export const prerender = true;

export const GET: APIRoute = () => {
  const { profile } = site;
  const manifest = webManifest({
    name: homeTitle({ name: profile.name, title: profile.title }),
    description: profile.tagline,
  });
  return new Response(JSON.stringify(manifest, null, 2), {
    headers: { 'Content-Type': 'application/manifest+json' },
  });
};
