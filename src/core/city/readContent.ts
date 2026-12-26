import { CITY_CONTENT_ID, type CityContent } from './contentTypes';

/**
 * The content the page was built with. Core cannot read collections, so `CityLayout.astro` writes
 * it into the page as JSON; the modules that read it load only after the HTML. On the server the
 * layout leaves it in `siteContent` before it loads them (ADR-106).
 */
function read(): CityContent {
  if (typeof document === 'undefined') {
    const { siteContent } = globalThis as { siteContent?: CityContent };
    if (!siteContent) throw new Error('Set globalThis.siteContent before loading the city');
    return siteContent;
  }
  const text = document.getElementById(CITY_CONTENT_ID)?.textContent;
  if (!text) throw new Error(`The page has no #${CITY_CONTENT_ID} block`);
  return JSON.parse(text) as CityContent;
}

export const CONTENT: CityContent = read();
