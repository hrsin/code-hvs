import type { Kit } from './kit';
import type { Rng } from '../engine/rng';
import type { Surf } from './surfaces';
import { cornice, planter, sides, tree } from './parts';
import { waterTank, plant, duct, skylight } from './roof-things';

/** Dresses a flat roof so it reads as used: garden end, plant end, tank, stair head, cables, people's things. */
export function dressRoof(k: Kit, w: number, d: number, y: number, rng: Rng, wall: Surf): void {
  y += 0.04; // clear of the cornice's own top face
  k.flat('solid', -w / 2, -d / 2, w / 2, d / 2, y, { surf: 'bitumen', ao: [0.85, 0.85] });
  for (const R of sides(w, d, y, y + 1.2)) {
    k.wall(
      'solid',
      [R.o[0] - R.n[0] * 0.4 + R.r[0] * R.w, y, R.o[2] - R.n[2] * 0.4 + R.r[2] * R.w],
      [-R.r[0], 0, -R.r[2]],
      [-R.n[0], 0, -R.n[2]],
      R.w,
      1.2,
      { surf: wall, drip: 0.05, base: 0 },
    );
  }
  for (const [x, z, a, b] of [
    [0, d / 2 - 0.2, w + 0.3, 0.65],
    [0, -d / 2 + 0.2, w + 0.3, 0.65],
    [w / 2 - 0.2, 0, 0.65, d],
    [-w / 2 + 0.2, 0, 0.65, d],
  ] as const) {
    k.box('limestoneTrim', x, y + 1.2, z, a, 0.2, b, {}, '');
  }
  // garden terrace: timber deck, pergola, planting
  const gx = -w * 0.27;
  const gz = d * 0.2;
  const gw = w * 0.36;
  const gd = d * 0.44;
  k.box('timber', gx, y, gz, gw, 0.25, gd, { v0: 0 });
  for (let i = 0; i < 4; i++) {
    for (const s of [-1, 1]) {
      k.box('timber', gx - gw * 0.3 + i * gw * 0.2, y + 0.25, gz + s * gd * 0.26, 0.16, 2.7, 0.16);
    }
  }
  for (let i = 0; i < 12; i++) {
    k.box(
      'timber',
      gx - gw * 0.34 + (i / 11) * gw * 0.68,
      y + 2.95,
      gz,
      0.1,
      0.16,
      gd * 0.62,
      {},
      '',
    );
  }
  for (const s of [-1, 1]) {
    k.box('timber', gx, y + 2.8, gz + s * gd * 0.26, gw * 0.74, 0.16, 0.12, {}, '');
  }
  planter(k, gx, y + 0.25, gz + gd / 2 - 0.5, gw * 0.9, 0.9, rng);
  planter(k, gx - gw / 2 + 0.5, y + 0.25, gz, 0.9, gd * 0.7, rng);
  planter(k, gx + gw / 2 - 0.5, y + 0.25, gz - 1, 0.9, gd * 0.5, rng);
  tree(k, gx - gw * 0.36, y + 0.3, gz - gd * 0.36, 5.4, rng);
  tree(k, gx + gw * 0.4, y + 0.3, gz + gd * 0.36, 4.4, rng);
  for (let i = 0; i < 9; i++) {
    k.flat(
      'lamp',
      gx - gw * 0.32 + i * gw * 0.08,
      gz - 0.05,
      gx - gw * 0.32 + i * gw * 0.08 + 0.12,
      gz + 0.07,
      y + 2.7,
      { relief: 1 },
      false,
    );
  }
  for (const [x, z] of [
    [-0.12, 0.05],
    [0.16, -0.1],
  ] as const) {
    const X = gx + x * gw;
    const Z = gz + z * gd;
    k.lathe(
      'timber',
      X,
      Z,
      [
        [0.06, y + 0.25],
        [0.06, y + 0.95],
        [0.6, y + 0.95],
        [0.6, y + 1.0],
        [0.01, y + 1.0],
      ],
      14,
    );
    for (let j = 0; j < 3; j++) {
      k.box(
        'greenSteel',
        X + Math.cos(j * 2.1) * 1.0,
        y + 0.25,
        Z + Math.sin(j * 2.1) * 1.0,
        0.42,
        0.45,
        0.42,
      );
    }
  }
  // stair head with a lit door
  const sx = w * 0.1;
  const sz = -d * 0.3;
  k.box(wall, sx, y, sz, 5, 3.2, 4, { base: 0, drip: 0.1 });
  cornicePatch(k, sx, sz, y + 3.2, 5, 4);
  k.wall('solid', [sx - 0.6, y, sz + 2.02], [1, 0, 0], [0, 0, 1], 1.2, 2.2, { surf: 'greenSteel' });
  k.box('darkSteel', sx, y + 2.45, sz + 2.2, 0.5, 0.16, 0.4);
  k.flat('lamp', sx - 0.18, sz + 2.05, sx + 0.18, sz + 2.35, y + 2.44, { relief: 3 }, false);
  waterTank(k, w * 0.34, y, -d * 0.28, 2.3);
  waterTank(k, w * 0.2, y, -d * 0.36, 1.7);
  plant(k, w * 0.32, y, d * 0.12, 6.5, 3.4, 2.4, 3);
  plant(k, w * 0.18, y, d * 0.31, 4.2, 2.8, 1.9, 2);
  duct(k, w * 0.12, d * 0.12, w * 0.24, d * 0.12, y, 0.42);
  duct(k, w * 0.12, d * 0.12, w * 0.12, -d * 0.16, y, 0.34);
  duct(k, w * 0.34, d * 0.2, w * 0.34, d * 0.4, y, 0.5);
  skylight(k, w * 0.0, y, d * -0.05, 6.4, 3.2);
  for (let i = 0; i < 6; i++) {
    const x = rng.range(-0.44, 0.44) * w;
    const z = rng.chance(0.5) ? -d * 0.44 : rng.range(-0.44, -0.12) * d;
    const h = rng.range(0.9, 2.1);
    k.lathe(
      'galvanised',
      x,
      z,
      [
        [0.16, y],
        [0.16, y + h],
        [0.32, y + h + 0.05],
        [0.32, y + h + 0.3],
        [0.03, y + h + 0.42],
      ],
      10,
    );
  }
  for (let i = 0; i < 5; i++) {
    const x = rng.range(-0.4, 0.4) * w;
    k.box(
      rng.pick(['timber', 'canvasRed', 'greenSteel'] as const),
      x,
      y,
      rng.range(-0.44, -0.36) * d,
      rng.range(0.6, 1.6),
      rng.range(0.4, 1.0),
      rng.range(0.6, 1.1),
      { base: 0 },
    );
  }
}

function cornicePatch(k: Kit, x: number, z: number, y: number, w: number, d: number): void {
  cornice(k, w, d, y, [[0.25, 0.25]], 'limestoneTrim', 0, x, z);
}
