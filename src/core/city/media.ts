/** A media query to read live. On the server, where the pages' first screens are made (ADR-106), nothing matches. */
export const media = (query: string): MediaQueryList =>
  typeof matchMedia === 'undefined'
    ? ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
      } as unknown as MediaQueryList)
    : matchMedia(query);

/** The breakpoint at which the panels move to the foot of the page (styles.css): there flying is not offered (ADR-102). */
export const NARROW = '(max-width: 760px), (max-aspect-ratio: 9/10)';
