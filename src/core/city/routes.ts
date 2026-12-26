/**
 * The city's addresses. `/` is the city itself; every other address is a page that stands over
 * it. `/experience` and `/skills` each show one part of the About page, as a page of its own.
 */
export type PageId = 'about' | 'projects' | 'contact';
export type CityRoute =
  | { page: 'home' }
  | { page: PageId; section?: 'experience' | 'skills' }
  | { page: 'project'; slug: string };

export const HOME = '/';
export const ABOUT = '/about';
export const PROJECTS_PAGE = '/projects';
export const CONTACT = '/contact';

/** The route an address names, or null for one that isn't the city's (the lab, a file…). */
export function parseRoute(pathname: string): CityRoute | null {
  const path = pathname.replace(/\/+$/, '') || '/';
  switch (path) {
    case '/':
      return { page: 'home' };
    case '/about':
      return { page: 'about' };
    case '/experience':
      return { page: 'about', section: 'experience' };
    case '/skills':
      return { page: 'about', section: 'skills' };
    case '/projects':
      return { page: 'projects' };
    case '/contact':
      return { page: 'contact' };
  }
  const slug = /^\/projects\/([a-z0-9-]+)$/.exec(path)?.[1];
  return slug ? { page: 'project', slug } : null;
}
