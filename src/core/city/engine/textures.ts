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

export async function loadTextures(renderer: THREE.WebGLRenderer): Promise<Textures> {
  const loader = new THREE.TextureLoader();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const load = async (url: string, srgb: boolean) => {
    const t = await loader.loadAsync(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const entries = await Promise.all(
    Object.entries(SETS).map(async ([key, { id, size }]) => {
      const base = `/textures/${id}/${id}`;
      const [diff, nor, rough] = await Promise.all([
        load(`${base}_diff.webp`, true),
        load(`${base}_nor_gl.webp`, false),
        load(`${base}_rough.webp`, false),
      ]);
      return [
        key,
        {
          diff,
          nor,
          rough,
          size,
          lum: Math.max(0.02, meanLuminance(diff.image as CanvasImageSource)),
        },
      ] as const;
    }),
  );
  return Object.fromEntries(entries) as Textures;
}

/** A copy of a set's texture with its own repeat (textures share one image on the GPU). */
export function tiled(t: THREE.Texture, repeat: number): THREE.Texture {
  const c = t.clone();
  c.repeat.set(repeat, repeat);
  c.needsUpdate = true;
  return c;
}
