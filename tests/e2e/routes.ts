/** Every public route (one project stands in for /projects/[slug]): the city's. */
export const CITY_ROUTES = [
  '/',
  '/about',
  '/projects',
  '/projects/six-layer-ecu',
  '/experience',
  '/skills',
  '/contact',
] as const;
/** Pages with the classic shell (BaseLayout) anyone can open. */
export const SHELL_ROUTES = ['/lab/login', '/no-such-page', '/privacy'] as const;
