import { useMemo, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import type { Section } from '@core/city/content';
import type { EngineHandle } from '@core/city/engine/Engine';
import { SECTION_IDS, sectionAnchor, TOTAL } from '@core/city/engine/timeline';
import { parseRoute, type CityRoute, type PageId } from '@core/city/routes';

// Moving between the site's addresses without reloading, so the city is built once. The addresses are real: the
// server has a page for each (src/pages), they can be shared, and the browser's back button closes them.

export { ABOUT, CONTACT, PROJECTS_PAGE, type PageId } from '@core/city/routes';

/** What this site leaves in the history entries it makes: "back" then returns to where the visitor was. */
const MARK = { fromSite: true };
const fromSite = () => (history.state as { fromSite?: boolean } | null)?.fromSite === true;

const subscribe = (onChange: () => void) => {
  addEventListener('popstate', onChange);
  return () => removeEventListener('popstate', onChange);
};
const tell = (): void =>
  void dispatchEvent(new PopStateEvent('popstate', { state: history.state }));

/** How far down each page was left, so coming back from a project lands on the same spot. */
export const kept: Record<PageId, number> = { about: 0, projects: 0, contact: 0 };

export const usePath = () => useSyncExternalStore(subscribe, () => location.pathname);
export function useCityRoute(): CityRoute {
  const path = usePath();
  return useMemo(() => parseRoute(path) ?? { page: 'home' }, [path]);
}
/** The page standing over the city, if any (a project's page is the showcase's). */
export function usePage(): { id: PageId; section?: 'experience' | 'skills' } | null {
  const route = useCityRoute();
  return useMemo(
    () =>
      route.page === 'home' || route.page === 'project'
        ? null
        : { id: route.page, section: route.section },
    [route],
  );
}

/** Where a section rests on the page's scroll while the city is still being built. */
export function scrollToStop(id: Section['id'], behavior: ScrollBehavior): void {
  const way = document.documentElement.scrollHeight - innerHeight;
  scrollTo({ top: (sectionAnchor(SECTION_IDS.indexOf(id)) / TOTAL) * way, behavior });
}

/** To a section of the city: a flight, or a scroll when the city isn't running. */
export function fly(id: Section['id'], engine: EngineHandle | null): void {
  if (engine) return engine.scrollToSection(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const behavior = calm ? 'auto' : 'smooth';
  if (document.documentElement.dataset.city === 'loading') return scrollToStop(id, behavior);
  document.getElementById(id)?.scrollIntoView({ behavior });
}

/** Is this one of the addresses `follow` can open without a reload? */
export const isSiteLink = (href: string | null | undefined): href is string =>
  !!href?.startsWith('/') && parseRoute(href.split('#')[0]!) !== null;

/** Goes where one of the site's own links points: a page, a project, or (/#contact) a section of the city. */
export function follow(href: string, engine: EngineHandle | null): void {
  const [path = '/', hash] = href.split('#');
  const route = parseRoute(path);
  if (!route) return location.assign(href);
  if (route.page === 'home') {
    if (location.pathname !== '/') {
      history.pushState(MARK, '', '/');
      flushSync(tell); // the section flown to may not have been made yet (App.tsx, `unseen`)
    }
    return fly((hash ?? 'hero') as Section['id'], engine);
  }
  if (route.page !== 'project') kept[route.page] = 0;
  history.pushState(MARK, '', href);
  tell();
}

/** Back through history if the visitor came from the site, else to the city. */
export function closePage(): void {
  const route = parseRoute(location.pathname);
  if (route && route.page !== 'home' && route.page !== 'project') kept[route.page] = 0;
  if (fromSite()) return history.back();
  history.replaceState(null, '', '/');
  tell();
}

/** Another project in place of the open one: no new history entry. */
export function replacePath(path: string): void {
  history.replaceState(history.state, '', path);
  tell();
}

/** A plain left click, rather than one that asks for a new tab. */
export const plainClick = (e: {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
