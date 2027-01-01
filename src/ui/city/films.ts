/**
 * The sizes of the city's film this build has, as folders (astro.config.mjs). They are not in git (ADR-123), and a page
 * that had to ask the server first would keep its visitor waiting for the answer (ADR-138). None: the live city.
 */
export const FILMS: readonly string[] =
  import.meta.env.PUBLIC_CITY_FILM === '1'
    ? String(import.meta.env.PUBLIC_CITY_FILMS)
        .split(' ')
        .filter(Boolean)
    : [];
