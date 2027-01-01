/** Where the scene's own files are served from: models/, paths/ and tex/ lie under it. Always from the root of the site, so that it works on any page. */
export const files = { base: '/' };

/** The files of the city besides its paths, under `files.base`. Named here so that they can be fetched ahead (film/ahead.ts). */
export const HERALD_FILE = 'models/herald.bin';
export const SCREENS_FILE = 'tex/screens.jpg';
/** The lettering it writes with. */
export const FACES = [
  '40px Federo',
  '16px "IBM Plex Sans"',
  '600 16px "IBM Plex Sans"',
  '16px "IBM Plex Mono"',
] as const;

/** The format of the surface scans that the graphics card reads as it is, by what it says it can do. */
export const scanKind = (has: (feature: string) => boolean): 'bc7' | 'astc' | null =>
  has('texture-compression-bc') ? 'bc7' : has('texture-compression-astc') ? 'astc' : null;
export const scansFile = (size: number, kind: 'bc7' | 'astc'): string =>
  `scans-${size}-${kind}.ktx2`;
