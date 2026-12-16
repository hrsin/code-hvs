import { CITY_CONTENT_ID, type CityContent } from './contentTypes';

/**
 * The content the page was built with. Core cannot read collections, so `CityLayout.astro` writes
 * it into the page as JSON; the modules that read it load only in the browser, after the HTML.
 */
function read(): CityContent {
  const text = document.getElementById(CITY_CONTENT_ID)?.textContent;
  if (!text) throw new Error(`The page has no #${CITY_CONTENT_ID} block`);
  return JSON.parse(text) as CityContent;
}

export const CONTENT: CityContent = read();
