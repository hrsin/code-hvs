import { Kit } from '../../city/kit';
import type { Cloth } from './cloth';
import type { Rng } from '../../engine/rng';
import { DYES, LINEN } from './sign-names';
import type { Gaps } from '../../city/clearance';
import type { Spot } from '../../city/plan';
import type { Poster } from './boards';
import { COUNT } from './art';

/** Two posters on a steel frame, turned towards whoever flies in, with a rail of lamps below. */
export function billboard(
  k: Kit,
  s: Spot,
  y: number,
  gap: Gaps,
  out: Poster[],
  next: () => number,
): void {
  const eye = gap.before(s.x, s.z);
  const turn = Math.atan2(eye.x - s.x, eye.z - s.z);
  const w = 6.2;
  const h = 9.3;
  const base = y + 3.4;
  if (gap.full(s.x, base + 5, s.z) < 24) return;
  const back = k.at(s.x, 0, s.z, turn);
  k.box('darkSteel', 0, base - 0.4, -0.35, w * 2 + 1.4, h + 0.8, 0.5, { drip: 0.3 }, '');
  k.box('bronze', 0, base + h + 0.4, -0.2, w * 2 + 2, 0.4, 0.9, {}, '');
  k.box('bronze', 0, base - 0.75, -0.2, w * 2 + 2, 0.35, 0.9, {}, '');
  for (const e of [-1, 1]) {
    k.box('bronze', e * (w + 0.75), base - 0.4, -0.2, 0.3, h + 0.8, 0.9, {}, '');
    for (const x of [0.4, 0.86]) {
      k.box('galvanised', e * w * x, y - 1, -0.7, 0.3, h + 2.5, 0.3, {});
      k.box('galvanised', e * w * x, y - 1, -4.4, 0.3, 4.6, 0.3, {});
      k.box('galvanised', e * w * x, y + 3.2, -2.5, 0.22, 0.22, 3.9, {}, '');
    }
  }
  k.box('darkSteel', 0, base - 0.72, 1.1, w * 2, 0.24, 0.42, {}, '');
  k.flat('lamp', -w, 0.94, w, 1.26, base - 0.47, { relief: 1 });
  for (const e of [-1, 0, 1]) {
    k.box('darkSteel', e * w * 0.8, base - 0.62, 0.5, 0.12, 0.12, 1.3, {}, '');
  }
  back();
  for (const e of [-1, 1]) {
    const o = (e * w) / 2 + e * 0.1;
    out.push({
      x: s.x + Math.cos(turn) * o,
      y: base + h / 2,
      z: s.z - Math.sin(turn) * o,
      turn,
      w,
      h,
      art: next() % COUNT,
      lit: 1,
    });
  }
}

export function flag(
  k: Kit,
  out: Cloth[],
  x: number,
  y: number,
  z: number,
  rng: Rng,
  tall: number,
  gap: Gaps,
): void {
  if (gap.full(x, y + tall, z) < 11) return;
  k.lathe(
    'galvanised',
    x,
    z,
    [
      [0.09, y - 0.6],
      [0.05, y + tall],
      [0.001, y + tall],
    ],
    5,
    {},
  );
  k.lathe(
    'brass',
    x,
    z,
    [
      [0.001, y + tall - 0.05],
      [0.13, y + tall + 0.08],
      [0.001, y + tall + 0.22],
    ],
    6,
    {},
  );
  const [a, b] = rng.pick(DYES);
  out.push({
    kind: 'flag',
    at: [x, y + tall - 0.1, z],
    turn: 0.45 + rng.range(-0.12, 0.12),
    w: tall * 0.52,
    h: tall * 0.32,
    a,
    b,
  });
}

/** A washing line between two poles on a flat roof. */
export function line(
  k: Kit,
  out: Cloth[],
  x: number,
  y: number,
  z: number,
  turn: number,
  rng: Rng,
): void {
  const back = k.at(x, 0, z, turn);
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  for (const e of [-1, 1]) {
    k.lathe(
      'galvanised',
      e * 7,
      0,
      [
        [0.05, y - 0.5],
        [0.05, y + 2.5],
        [0.001, y + 2.5],
      ],
      5,
      {},
    );
  }
  k.box('timber', 0, y + 2.4, 0, 14, 0.02, 0.02, {}, '');
  back();
  for (let u = -6; u < 6;) {
    const w = rng.range(0.5, 1.9);
    const a = rng.pick(LINEN);
    out.push({
      kind: 'sheet',
      at: [x + (u + w / 2) * c, y + 2.41, z - (u + w / 2) * s],
      turn,
      w,
      h: w < 0.9 ? rng.range(0.6, 0.9) : rng.range(1.2, 1.7),
      a,
      b: a,
    });
    u += w + rng.range(0.1, 0.5);
  }
}
