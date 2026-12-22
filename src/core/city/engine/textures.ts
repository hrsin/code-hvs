import * as THREE from 'three';

// Photo-scanned PBR texture sets (Poly Haven, CC0), served from public/textures as WebP.
// Originals are kept in assets-src/textures (1k JPG) for re-export.
//
// Each set: colour (sRGB), OpenGL normal map, roughness. `size` is the real-world width the
// image covers, in metres, so shaders can tile it at true scale. `lum` is the colour map's
// mean linear luminance: shaders divide by it, so the photo adds grain and stains while the
// scene keeps control of the overall tint and brightness.

export interface TexSet {
  diff: THREE.Texture;
  nor: THREE.Texture;
  rough: THREE.Texture;
  size: number;
  lum: number;
}

const SETS = {
  facadePanels: { id: 'concrete_panels', size: 8 },
  facadeWall: { id: 'concrete_wall_008', size: 2.71 },
  asphalt: { id: 'asphalt_02', size: 3 },
  pavement: { id: 'concrete_pavement', size: 1.8 },
  metal: { id: 'metal_plate_02', size: 2 },
} as const;

export type Textures = Record<keyof typeof SETS, TexSet>;

function meanLuminance(img: CanvasImageSource): number {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, 32, 32);
  const d = g.getImageData(0, 0, 32, 32).data;
  const lin = (v: number) => {
    const x = v / 255;
    return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  };
  let s = 0;
  for (let i = 0; i < d.length; i += 4)
    s += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
  return s / (d.length / 4);
}

/** The towers' walls are in the first view; the street and the metro are far below it. */
type Wall = 'facadePanels' | 'facadeWall';
export type WallTextures = Pick<Textures, Wall>;
export type StreetTextures = Omit<Textures, Wall>;

const fetchSet = async (id: string) => {
  const loader = new THREE.ImageLoader();
  const base = `/textures/${id}/${id}`;
  const [diff, nor, rough] = await Promise.all(
    ['diff', 'nor_gl', 'rough'].map((map) => loader.loadAsync(`${base}_${map}.webp`)),
  );
  return { diff, nor, rough };
};

const luminanceOf = (img: CanvasImageSource) => Math.max(0.02, meanLuminance(img));

function setOf(
  renderer: THREE.WebGLRenderer,
  img: { diff: TexImageSource; nor: TexImageSource; rough: TexImageSource },
  size: number,
): TexSet {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const make = (image: TexImageSource, srgb = false) => {
    const t = new THREE.Texture(image);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return {
    diff: make(img.diff, true),
    nor: make(img.nor),
    rough: make(img.rough),
    size,
    lum: luminanceOf(img.diff as CanvasImageSource),
  };
}

export async function loadWalls(renderer: THREE.WebGLRenderer): Promise<WallTextures> {
  const [a, b] = [SETS.facadePanels, SETS.facadeWall];
  const [panels, wall] = await Promise.all([fetchSet(a.id), fetchSet(b.id)]);
  return {
    facadePanels: setOf(renderer, panels, a.size),
    facadeWall: setOf(renderer, wall, b.size),
  };
}

const plain = (colour: string): HTMLCanvasElement => {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const g = c.getContext('2d')!;
  g.fillStyle = colour;
  g.fillRect(0, 0, 1, 1);
  return c;
};

/**
 * Gives a texture and its copies another image and sends it to the card. They share one texture there, which can't
 * change its size: every copy lets go of the old one before the first asks for the new.
 */
export function swapImage(
  renderer: Pick<THREE.WebGLRenderer, 'initTexture'>,
  all: THREE.Texture[],
  image: TexImageSource,
): void {
  for (const t of all) {
    t.source.data = image;
    t.dispose();
  }
  for (const t of all) {
    t.needsUpdate = true;
    renderer.initTexture(t);
  }
}

export interface Street {
  /** Usable at once: plain colours until `load` has put the photos in. A material that has them never recompiles. */
  textures: StreetTextures;
  /** Downloads the photos. */
  load(): Promise<void>;
  /** Puts the next photo in place and on the graphics card (a few ms each); false when there are no more. */
  place(): boolean;
}

/** The street's and the metro's textures, for after the first view. */
export function createStreetTextures(renderer: THREE.WebGLRenderer): Street {
  const blank = { diff: plain('#808080'), nor: plain('#8080ff'), rough: plain('#999999') };
  const textures = {
    asphalt: setOf(renderer, blank, SETS.asphalt.size),
    pavement: setOf(renderer, blank, SETS.pavement.size),
    metal: setOf(renderer, blank, SETS.metal.size),
  };
  const due: (() => void)[] = [];
  return {
    textures,
    async load() {
      const names = Object.keys(textures) as (keyof StreetTextures)[];
      const images = await Promise.all(names.map((n) => fetchSet(SETS[n].id)));
      names.forEach((name, i) => {
        const set = textures[name];
        for (const map of ['diff', 'nor', 'rough'] as const)
          due.push(() => {
            swapImage(renderer, [set[map], ...(copies.get(set[map]) ?? [])], images[i][map]);
            if (map === 'diff') set.lum = luminanceOf(images[i].diff);
          });
      });
    },
    place() {
      due.shift()?.();
      return due.length > 0;
    },
  };
}

/** The copies `tiled` made of a texture: they share its image. */
const copies = new WeakMap<THREE.Texture, THREE.Texture[]>();

/** A copy of a set's texture with its own repeat (textures share one image on the GPU). */
export function tiled(t: THREE.Texture, repeat: number): THREE.Texture {
  const c = t.clone();
  c.repeat.set(repeat, repeat);
  c.needsUpdate = true;
  copies.set(t, [...(copies.get(t) ?? []), c]);
  return c;
}
