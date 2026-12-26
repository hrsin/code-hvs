import type { Kit } from './kit';
import type { Rng } from '../engine/rng';
import { type Run, type Skin, at, pier, lean, opening, ledge } from './facade-parts';

/** 0 is walk-up detail with real openings, 1 is piers with painted windows, 2 is silhouette and tone only. */
export type Lod = 0 | 1 | 2;

/** Fills a stretch of wall between two heights with piers, spandrels and windows. */
export function facade(k: Kit, R: Run, S: Skin, lod: Lod, rng: Rng): void {
  const H = R.y1 - R.y0;
  const corner = R.corner ?? Math.min(2.4, R.w * 0.08);
  const W = R.w - corner * 2;
  const n = Math.max(1, Math.round(W / S.bay));
  const bay = W / n;
  const floors = Math.max(1, Math.round(H / S.floor));
  const fh = H / floors;
  const seed = Math.floor(rng.range(0, 320)) / 8;
  /* whole eighths: the shader rounds to these, and anything between would speckle */ const L =
    R.lamps ? bay : 0;
  const base0 = R.lamps ? 0 : 50;
  if (lod === 2 || S.bands) return banded(k, R, S, lod, rng, floors, fh, seed);
  // corners are solid piers in two steps, so the tower turns with weight
  for (const e of [0, 1]) {
    const u = e ? R.w - corner / 2 : corner / 2;
    k.wall('solid', at(R, u - corner / 2, R.y0, 0), R.r, R.n, corner, H, {
      surf: S.wall,
      drip: R.ledge ?? 0.2,
      base: 0,
      u0: u,
      v0: R.y0,
      lamps: L,
    });
    if (corner > 1.2) pier(k, R, u, corner * 0.56, S.pierD * 0.6, 0, R.y0, R.y1, S.pier, 0, L, 0.2);
  }
  for (let i = 0; i <= n; i++) {
    const u = corner + i * bay;
    const big = S.major > 0 && i % S.major === 0;
    const w = S.pierW * (big ? 1.35 : 1);
    const d = S.pierD * (big ? 1.5 : 1);
    const top = R.y1 - (big ? 0 : fh * 0.35);
    pier(k, R, u, w + 0.55, d * 0.42, -S.recess, R.y0, R.y1, S.wall, 0, L, 0.2);
    pier(k, R, u, w, d, d * 0.42, R.y0, top, S.pier, S.pierRelief, L, 0.2);
    if (!big) {
      k.quad(
        'solid',
        at(R, u - w / 2, top, d),
        at(R, u + w / 2, top, d),
        at(R, u + w / 2, top + 0.5, d * 0.42),
        at(R, u - w / 2, top + 0.5, d * 0.42),
        [R.n[0] * 0.6, 0.8, R.n[2] * 0.6],
        { surf: S.pier },
      );
    }
  }
  const half = (S.pierW + 0.55) / 2;
  for (let i = 0; i < n; i++) {
    const u = corner + i * bay + half;
    const w = bay - half * 2;
    if (w < 0.5) continue;
    if (lod === 1) {
      k.wall('strip', at(R, u, R.y0, -0.25), R.r, R.n, w, H, {
        surf: S.spandrel,
        relief: Math.round(S.winH * 100),
        seedA: lean(S),
        seedB: Math.round(fh * 10),
        u0: u,
        v0: 0,
        drip: 0.3,
        base: base0,
        lamps: seed,
        ao: [0.9, 0.9],
      });
      continue;
    }
    for (let f = 0; f < floors; f++) {
      const y = R.y0 + f * fh;
      const drip = (floors - 1 - f) * fh;
      const isPlant = S.plant > 0 && f % S.plant === S.plant - 1;
      const wh = fh * S.winH;
      const sill = (fh - wh) * 0.62;
      if (isPlant) {
        k.wall('solid', at(R, u, y, -0.45), R.r, R.n, w, fh, {
          surf: 'darkSteel',
          relief: 0,
          ao: [0.6, 0.45],
          base: f * fh + base0,
        });
        for (let j = 0; j < 7; j++) {
          k.quad(
            'solid',
            at(R, u, y + (j / 7) * fh, -0.05),
            at(R, u + w, y + (j / 7) * fh, -0.05),
            at(R, u + w, y + ((j + 0.75) / 7) * fh, -0.38),
            at(R, u, y + ((j + 0.75) / 7) * fh, -0.38),
            [R.n[0] * 0.55, 0.83, R.n[2] * 0.55],
            { surf: S.metal, ao: [0.95, 0.5] },
          );
        }
        continue;
      }
      k.wall('solid', at(R, u, y, 0), R.r, R.n, w, sill, {
        surf: S.spandrel,
        relief: S.relief,
        drip: Math.min(drip, 0.35),
        base: f * fh + base0 - (L ? 0 : 0),
        u0: u,
        v0: y,
        lamps: L,
        ao: [0.8, 0.95],
      });
      k.wall('solid', at(R, u, y + sill + wh, 0), R.r, R.n, w, fh - sill - wh, {
        surf: S.wall,
        drip: 0.1,
        base: f * fh + sill + wh + base0,
        u0: u,
        v0: y + sill + wh,
        lamps: L,
        ao: [0.9, 0.8],
      });
      opening(
        k,
        R,
        u,
        w,
        y + sill,
        wh,
        S.recess,
        S,
        rng,
        Math.floor(seed * 8 + f) % 400,
        f * fh + sill + base0,
      );
    }
  }
}

/** Streamline walls: long window ribbons between projecting ledges. Also the silhouette version of everything else. */
function banded(
  k: Kit,
  R: Run,
  S: Skin,
  lod: Lod,
  rng: Rng,
  floors: number,
  fh: number,
  seed: number,
): void {
  const H = R.y1 - R.y0;
  if (lod === 2 || (lod === 1 && !S.bands)) {
    k.wall('strip', at(R, 0, R.y0, 0), R.r, R.n, R.w, H, {
      surf: S.wall,
      relief: Math.round(S.winH * 62),
      seedA: lean(S),
      seedB: Math.round(fh * 10),
      lamps: seed,
      base: 50,
    });
    return;
  }
  const wh = fh * S.winH;
  if (lod === 1) {
    k.wall('strip', at(R, 0, R.y0, -0.3), R.r, R.n, R.w, H, {
      surf: S.wall,
      relief: Math.round(S.winH * 100),
      seedA: lean(S),
      seedB: Math.round(fh * 10),
      lamps: seed,
      base: 50,
    });
    for (let f = 0; f < floors; f += 1) {
      k.wall(
        'solid',
        at(R, 0, R.y0 + f * fh + 0.1, S.pierD * 0.5),
        R.r,
        R.n,
        R.w,
        (fh - wh) * 0.6,
        { surf: S.trim, drip: 0.1, u0: 0 },
      );
    }
    return;
  }
  const n = Math.max(1, Math.round(R.w / S.bay));
  const bay = R.w / n;
  for (let f = 0; f < floors; f++) {
    const y = R.y0 + f * fh;
    const sill = fh - wh;
    k.wall('solid', at(R, 0, y, 0), R.r, R.n, R.w, sill, { surf: S.wall, drip: 0.3, u0: 0, v0: y });
    ledge(k, R, 0, R.w, y + sill - 0.34, 0.34, S.pierD, S.trim, 0, false);
    ledge(k, R, 0, R.w, y, 0.2, S.pierD * 0.45, S.metal, 0, false);
    for (let i = 0; i < n; i++) {
      opening(
        k,
        R,
        i * bay + 0.12,
        bay - 0.24,
        y + sill,
        wh,
        S.recess,
        S,
        rng,
        Math.floor(seed * 8 + f) % 400,
        50,
      );
    }
    for (let i = 0; i <= n; i++) {
      if (i === 0 || i < n) {
        k.wall('solid', at(R, i * bay - 0.12, y + sill, 0), R.r, R.n, 0.24, wh, { surf: S.metal });
      }
    }
  }
}
