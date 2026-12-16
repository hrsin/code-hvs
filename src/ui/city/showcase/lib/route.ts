import { useMemo } from 'react';
import { closePage, follow, replacePath, useCityRoute } from '../../ui/pages';

/** The open project's slug (null on the showcase) and ways to change it: projects live at /projects/<slug>. */
export function useRoute() {
  const route = useCityRoute();
  const slug = route.page === 'project' ? route.slug : null;
  return useMemo(
    () => ({
      slug,
      open: (next: string) => follow(`/projects/${next}`, null),
      replace: (next: string) => replacePath(`/projects/${next}`),
      close: closePage,
    }),
    [slug],
  );
}
