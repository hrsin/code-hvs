// Build-time OG/Twitter images, one per indexable page and project (ADR-032).
import type { APIRoute, GetStaticPaths } from 'astro';
import { loadContent } from '@ui/lib/content';
import { renderOgPng } from '@ui/lib/og';
import { allSeoPages, type SeoPage } from '@core/seo/pages';

export const prerender = true;

export const getStaticPaths = (async () => {
  const content = await loadContent();
  return allSeoPages(content).map((page) => ({
    params: { key: page.key },
    props: { page, domain: content.profile.domain, name: content.profile.name },
  }));
}) satisfies GetStaticPaths;

interface Props {
  page: SeoPage;
  domain: string;
  name: string;
}

export const GET: APIRoute<Props> = async ({ props }) => {
  const { page, domain, name } = props;
  const png = await renderOgPng({ ...page.card, description: page.description, domain, name });
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
