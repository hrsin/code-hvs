import type { Kit } from './kit';
import { block, cornice, dentils, sides, terrace } from './parts';
import type { Surf } from './surfaces';
import { facade, type Lod } from './facade';
import type { Skin } from './facade-parts';
import type { Rng } from '../engine/rng';

/** Everything a design may vary, so one set of rules gives many towers. */
export interface Params {
  w: number;
  d: number;
  h: number;
  skin: Skin;
  crown: Surf;
  steps: number;
  mast: boolean;
  rng: Rng;
  lod: Lod;
}

export type Design = (k: Kit, p: Params) => number;

const lampsFor = (S: Skin, w: number) => {
  const c = Math.min(2.4, w * 0.08);
  const n = Math.max(1, Math.round((w - c * 2) / S.bay));
  return (w - c * 2) / n;
};

/** Tall lobby and podium that every tower stands on. */
export function podium(k: Kit, p: Params, h: number): number {
  const { w, d, skin: S, lod, rng } = p;
  const W = w + 5;
  const D = d + 5;
  const big: Skin = {
    ...S,
    bay: 6.4,
    pierW: 1.5,
    pierD: 0.9,
    floor: h,
    winH: 0.72,
    major: 0,
    relief: 1,
    lit: 3,
    plant: 0,
    style: 0,
    recess: 0.7,
    bands: false,
  };
  cornice(k, W, D, 0, [[1.4, 0.35]], 'darkGranite');
  for (const R of sides(W, D, 1.4, h)) facade(k, R, big, lod, rng);
  const y = cornice(
    k,
    W,
    D,
    h,
    [
      [0.5, 0.35],
      [1.3, 0.75],
      [0.35, 1.0],
    ],
    S.trim,
    6,
  );
  if (lod === 0) dentils(k, W + 0.7, D + 0.7, h - 0.1, 0.55, 0.45, 1.1, S.trim);
  terrace(k, W, D, w, d, y - 0.05, S, lod, rng, lampsFor(S, w));
  return y;
}

/** Stepped lattice or tube mast: never hair-thin, never longer than a fifth of the body. */
export function mast(k: Kit, y: number, h: number, surf: Surf, r = 0.9): void {
  k.lathe(
    surf,
    0,
    0,
    [
      [r * 1.7, y],
      [r * 1.7, y + h * 0.12],
      [r, y + h * 0.14],
      [r, y + h * 0.5],
      [r * 0.66, y + h * 0.52],
      [r * 0.66, y + h * 0.82],
      [r * 0.45, y + h * 0.84],
      [r * 0.45, y + h],
      [0.02, y + h * 1.03],
    ],
    10,
  );
  for (const t of [0.3, 0.62, 0.8]) {
    k.lathe(
      surf,
      0,
      0,
      [
        [r * 0.6, y + h * t],
        [r * 1.9, y + h * t + 0.3],
        [r * 1.9, y + h * t + 0.6],
        [r * 0.6, y + h * t + 0.9],
      ],
      12,
    );
  }
  k.box('darkSteel', 0, y + h * 1.0, 0, 0.5, 0.7, 0.5);
  k.flat('lamp', -0.4, -0.4, 0.4, 0.4, y + h * 1.045, { relief: 2 });
}

/** Shrinking storey blocks with lamp-lit terraces between them. Calls `top` with the last width. */
export function setbacks(
  k: Kit,
  p: Params,
  y0: number,
  y1: number,
  cuts: readonly (readonly [number, number])[],
): { y: number; w: number; d: number } {
  let { w, d } = p;
  let y = y0;
  const { skin: S, lod, rng } = p;
  const H = y1 - y0;
  cuts.forEach(([share, scale], i) => {
    const top = y0 + H * share;
    block(k, w, d, y, top, S, lod, rng, true);
    y = cornice(
      k,
      w,
      d,
      top,
      [
        [0.45, S.pierD + 0.15],
        [1.1, S.pierD + 0.45],
        [0.3, S.pierD + 0.75],
      ],
      S.trim,
      i % 2 ? 6 : 2,
    );
    if (lod === 0) {
      dentils(k, w + S.pierD * 2 + 0.3, d + S.pierD * 2 + 0.3, top - 0.1, 0.55, 0.35, 1.3, S.trim);
    }
    const nw = p.w * scale;
    const nd = p.d * scale;
    if (i < cuts.length - 1) {
      terrace(k, w + S.pierD, d + S.pierD, nw, nd, y - 0.02, S, lod, rng, lampsFor(S, nw));
    } else k.flat('solid', -w / 2, -d / 2, w / 2, d / 2, y, { surf: 'pavers' });
    w = nw;
    d = nd;
  });
  return { y, w, d };
}
