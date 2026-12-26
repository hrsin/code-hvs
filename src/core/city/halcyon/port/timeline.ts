/** The scroll as the live site's page reads it, before the city has been downloaded. Nothing here may import three.js, or all of it would land in the page's first script. */
import { holdRange, holdRest, TOTAL } from '../camera/holds';
export { TOTAL };

/** The live site calls its second section "about"; its label there is already "Experience". */
export type SectionId = 'hero' | 'about' | 'projects' | 'skills' | 'contact';
export const SECTION_IDS: SectionId[] = ['hero', 'about', 'projects', 'skills', 'contact'];

/** Where a section rests on the page's scroll. */
export const sectionAnchor = (i: number): number => holdRest(i);
const soft = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** How visible a section's panel is at a place on the scroll, for the page to use before the city is there. */
export function sectionOpacity(i: number, T: number): number {
  const [a, b] = holdRange(i);
  return (
    (i === 0 ? 1 : soft(a - 0.45, a + 0.05, T)) *
    (i === SECTION_IDS.length - 1 ? 1 : 1 - soft(b - 0.05, b + 0.45, T))
  );
}
/** Writes every section's visibility into `out` and returns the current section. */
export function readSections(T: number, out: number[]): number {
  let active = 0;
  let near = 1e9;
  SECTION_IDS.forEach((_, i) => {
    out[i] = sectionOpacity(i, T);
    const [a, b] = holdRange(i);
    const d = Math.max(a - T, T - b, 0);
    if (d < near) {
      near = d;
      active = i;
    }
  });
  return active;
}
