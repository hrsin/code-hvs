/**
 * The public site's real pages, from content (ADR-121): the fixed routes plus every project with
 * a public detail page (listed or unlisted). Analytics counts and shows only these. Server only.
 */
import { publicPages } from '@core/content/publicPages';
import { getDetailProjects } from '@core/content/selectors';
import { loadContent } from './content';

export async function sitePages(): Promise<ReadonlySet<string>> {
  const { projects } = await loadContent();
  return new Set(publicPages(getDetailProjects(projects).map((p) => p.slug)));
}
