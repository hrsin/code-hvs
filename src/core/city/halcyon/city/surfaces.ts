import { CLAD } from './surfaces-clad';
import { DISTRICTS } from './surfaces-districts';
import { STREET } from './surfaces-street';

/** Every surface. A vertex carries its number, which is its place here: add new ones at the end. */
export const SURFACES = { ...CLAD, ...STREET, ...DISTRICTS };
export type Surf = keyof typeof SURFACES;
export const SURF_NAMES = Object.keys(SURFACES) as Surf[];
export const surfId = (n: Surf): number => SURF_NAMES.indexOf(n);
