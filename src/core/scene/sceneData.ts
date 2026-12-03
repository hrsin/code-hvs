/**
 * Builds the plain data the scene displays from content (three-free, run at build time by the
 * UI adapter). Billboards show featured projects: those whose `sceneProp` is `billboard` first,
 * then the other featured ones by `order`, up to `max`. The detail line never invents text: it
 * is the headline (or first) metric, else the first stack items.
 */
import { getFeaturedProjects } from '@core/content/selectors';
import type { Project } from '@core/content/types';
import type { SceneBillboard, SceneData } from './types';

export const MAX_BILLBOARDS = 4;

export function billboardDetail(p: Project): string {
  const m = p.metrics.find((x) => x.headline) ?? p.metrics[0];
  if (m) return `${m.value} ${m.label}`;
  return p.stack.slice(0, 3).join(' · ');
}

export function toSceneData(projects: readonly Project[], max = MAX_BILLBOARDS): SceneData {
  const featured = getFeaturedProjects(projects);
  const ranked = [
    ...featured.filter((p) => p.sceneProp === 'billboard'),
    ...featured.filter((p) => p.sceneProp !== 'billboard'),
  ];
  const billboards: SceneBillboard[] = ranked.slice(0, max).map((p) => ({
    slug: p.slug,
    title: p.title,
    detail: billboardDetail(p),
    route: `/projects/${p.slug}`,
  }));
  return { billboards };
}
