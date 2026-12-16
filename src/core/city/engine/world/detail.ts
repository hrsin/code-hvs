import * as THREE from 'three';

// Procedural surface-detail textures (no downloads): small tileable canvases used as roughness
// and bump maps. Real surfaces are never perfectly uniform: fingerprints and wear on gloss,
// grain in wood, a weave in fabric. That variation is most of what reads as "real" up close.

const cache = new Map<string, THREE.Texture>();

function tileNoise(size: number, cells: number, seed: number): Float32Array {
  // value noise on a wrapping lattice: tiles without seams
  const rnd = (i: number, j: number) => {
    const x = ((i % cells) + cells) % cells;
    const y = ((j % cells) + cells) % cells;
    const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const out = new Float32Array(size * size);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const fx = (px / size) * cells;
      const fy = (py / size) * cells;
      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      let tx = fx - ix;
      let ty = fy - iy;
      tx = tx * tx * (3 - 2 * tx);
      ty = ty * ty * (3 - 2 * ty);
      const a = rnd(ix, iy);
      const b = rnd(ix + 1, iy);
      const c = rnd(ix, iy + 1);
      const d = rnd(ix + 1, iy + 1);
      out[py * size + px] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    }
  }
  return out;
}

function toTexture(
  size: number,
  fill: (i: number, x: number, y: number) => number,
  repeat: number,
  srgb = false,
): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const v = Math.max(0, Math.min(255, Math.round(fill(i, x, y) * 255)));
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function once(key: string, make: () => THREE.Texture): THREE.Texture {
  let t = cache.get(key);
  if (!t) {
    t = make();
    cache.set(key, t);
  }
  return t;
}

/** Roughness: mostly smooth with soft smudges and wipe marks (for gloss plastic, floors). */
export const smudgeMap = (repeat = 1) =>
  once('smudge' + repeat, () => {
    const S = 256;
    const a = tileNoise(S, 6, 1);
    const b = tileNoise(S, 24, 2);
    return toTexture(S, (i) => 0.62 + 0.5 * Math.max(0, a[i] - 0.5) + 0.12 * (b[i] - 0.5), repeat);
  });

/** Bump: very fine grain, like moulded or powder-coated plastic. */
export const grainMap = (repeat = 1) =>
  once('grain' + repeat, () => {
    const S = 256;
    const a = tileNoise(S, 128, 3);
    const b = tileNoise(S, 48, 4);
    return toTexture(S, (i) => 0.5 + 0.35 * (a[i] - 0.5) + 0.2 * (b[i] - 0.5), repeat);
  });

/** Bump: a tight woven fabric. */
export const weaveMap = (repeat = 1) =>
  once('weave' + repeat, () => {
    const S = 256;
    const n = tileNoise(S, 64, 5);
    const k = (2 * Math.PI * 48) / S;
    return toTexture(
      S,
      (i, x, y) => {
        const w = Math.sin(x * k) * Math.sin(y * k);
        return (
          0.5 +
          0.32 * (w > 0 ? Math.sin(x * k) : Math.sin(y * k)) * Math.sign(w) * 0.5 +
          0.15 * (n[i] - 0.5)
        );
      },
      repeat,
    );
  });

/** Colour: walnut-like grain running along U (multiplies the material colour). */
export const woodMap = (repeat = 1) =>
  once('wood' + repeat, () => {
    const S = 512;
    const warp = tileNoise(S, 4, 6);
    const fine = tileNoise(S, 64, 7);
    return toTexture(
      S,
      (i, x, y) => {
        const v = y / S + 0.12 * warp[i] + (0.002 * x) / S;
        const ring = 0.5 + 0.5 * Math.sin(v * Math.PI * 2 * 22);
        return 0.62 + 0.28 * Math.pow(ring, 3) + 0.18 * (fine[i] - 0.5);
      },
      repeat,
      true,
    );
  });

/** Bump: brushed metal, fine streaks along U. */
export const brushedMap = (repeat = 1) =>
  once('brushed' + repeat, () => {
    const S = 256;
    const n = tileNoise(S, 256, 8);
    return toTexture(
      S,
      (_i, x, y) => {
        // stretch the noise along x: average a short run of samples
        let s = 0;
        for (let k = 0; k < 12; k++) s += n[y * S + ((x + k * 5) % S)];
        return 0.5 + 0.6 * (s / 12 - 0.5);
      },
      repeat,
    );
  });
