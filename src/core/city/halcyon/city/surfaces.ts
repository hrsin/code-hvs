import { DISTRICTS } from './surfaces-districts';
import { STONE } from './surfaces-stone';
import { STREET } from './surfaces-street';

/** Every surface. A vertex carries its number, which is its place here: add new ones at the end. */
export const SURFACES = { ...STONE, ...STREET, ...DISTRICTS };
export type Surf = keyof typeof SURFACES;
export const SURF_NAMES = Object.keys(SURFACES) as Surf[];
export const surfId = (n: Surf): number => SURF_NAMES.indexOf(n);
