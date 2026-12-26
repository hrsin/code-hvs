/** A media query to read live. On the server, where the pages' first screens are made (ADR-106), nothing matches. */
export const media = (query: string): MediaQueryList =>
  typeof matchMedia === 'undefined'
    ? ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
      } as unknown as MediaQueryList)
    : matchMedia(query);
