import type { Emitter } from '../engine/glow';
import { ledge } from './facade-parts';
import { norm, type Kit, type P3 } from './kit';
import { block } from './parts';
import { Rng } from '../engine/rng';
import { SKINS } from './skins';
import { globe } from './street';
/** The tower a bridge lands on. It stands on the street and closes the end of the deck with a lit hall, so a bridge never stops in the air. */
function abutment(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  s: number,
  rise: number,
  halos: P3[],
): void {
  const r = new Rng(Math.round(y * 3 + z));
  const D = w + 11;
  const foot = y - 1.4;
  const at = (d: number): number => x + s * d;
  block(k, 21, D, 0, foot, SKINS.chrome, 1, r, false, at(11), z);
  k.box('champagneAluminium', at(10.8), foot, z, 23, 1.4, D + 1.4, { drip: 0.3 }, '');
  k.box('kerb', at(10.6), 0, z, 23, 5, D + 1.6, { base: 0 });
  // two gate piers beside the deck, a stepped lintel over it, and the hall behind
  block(k, 11, D, y, y + 23, SKINS.chrome, 1, r, false, at(16), z);
  k.box('champagneAluminium', at(16), y + 23, z, 12.4, 1.6, D + 1.4, { drip: 0.2 }, '');
  k.box('brushedSteel', at(16), y + 24.6, z, 8.6, 5, D - 5, { drip: 0.4 });
  k.box('verdigris', at(16), y + 29.6, z, 9.4, 1.1, D - 4.2, {}, '');
  k.lathe(
    'bronze',
    at(16),
    z,
    [
      [1.5, y + 30.7],
      [1.2, y + 33],
      [0.34, y + 35],
      [0.3, y + 41],
      [0.05, y + 42],
    ],
    12,
  );
  for (const e of [-1, 1]) {
    const Z = z + e * (w / 2 + 2.9);
    k.box('brushedSteel', at(5), y, Z, 9.6, 15, 4.6, { drip: 0.4, base: 0 });
    k.box('champagneAluminium', at(4.6), y + 15, Z, 10.6, 1.1, 5.6, { drip: 0.2 }, '');
    k.box('bronze', at(4.6), y + 16.1, Z, 6.6, 1.5, 3.4, {}, '');
    globe(k, at(1.6), y + 18.6, Z, 0.85);
    halos.push([at(1.6), y + 18.6, Z]);
    k.box('darkSteel', at(-0.05), y + 6, Z, 0.2, 5.4, 1.1, { relief: 1 }, '', 'lamp');
  }
  // the arch springs from steel shoes built into the tower
  for (const e of [-1, 1]) {
    for (const [d, h, L] of [
      [0.6, 3.4, 4.4],
      [1.3, 6.4, 3.4],
    ] as const) {
      k.box(
        'champagneAluminium',
        at(d - 0.4),
        y - 1.4 - rise - h * 0.62,
        z + e * (w / 2 - 1.1),
        3.4,
        h,
        L,
        { drip: 0.3 },
        '',
      );
    }
  }
  k.box('champagneAluminium', at(5), y + 11.2, z, 9, 3.4, w + 1.4, { drip: 0.3 }, '');
  k.box('bronze', at(0.35), y + 11.8, z, 0.4, 2.2, w * 0.7, {}, '');
  k.box('darkSteel', at(10.4), y + 0.2, z, 0.24, 8.4, w * 0.62, { relief: 5 }, '', 'lamp');
  for (let i = -2; i <= 2; i++) {
    k.box('bronze', at(10.2), y + 0.2, z + (i * w * 0.62) / 4, 0.4, 8.8, 0.24, {}, '');
  }
}
/** An arched sky bridge along x between two walls: steel deck, riveted steel arch, parapet lamps, a lit tram halt in the middle. */
export function skyBridge(
  k: Kit,
  x0: number,
  x1: number,
  y: number,
  z: number,
  w: number,
  rise: number,
  halos: P3[],
): Emitter[] {
  for (const s of [-1, 1]) abutment(k, s > 0 ? x1 : x0, y, z, w, s, rise, halos);
  const E: Emitter[] = [];
  const L = x1 - x0;
  const cx = (x0 + x1) / 2;
  const n = 24;
  const H = w / 2;
  k.box('brushedSteel', cx, y - 1.4, z, L, 1.4, w, { drip: 0.1, relief: 0 }, '');
  k.flat('solid', x0, z - H + 2.2, x1, z + H - 2.2, y + 0.02, { surf: 'asphalt' });
  for (const s of [-1, 1]) {
    const R = {
      o: [s > 0 ? x0 : x1, 0, z + s * H] as P3,
      r: [s, 0, 0] as P3,
      n: [0, 0, s] as P3,
      w: L,
      y0: y,
      y1: y,
    };
    ledge(k, R, 0, L, y - 0.35, 0.35, 0.5, 'champagneAluminium', 0, false);
    ledge(k, R, 0, L, y - 1.4, 0.3, 0.3, 'champagneAluminium', 0, false);
    k.box('champagneAluminium', cx, y + 1.05, z + s * (H - 0.15), L, 0.18, 0.5, {}, '');
    for (let i = 0; i < L / 0.8; i++) {
      k.box('brushedSteel', x0 + (i + 0.5) * 0.8, y, z + s * (H - 0.15), 0.26, 1.05, 0.22);
    }
    const at = (t: number, o: number): readonly [number, number] =>
      [x0 + L * t, y - 1.4 - rise + 4 * rise * t * (1 - t) - o] as const;
    const Z = z + s * (H - 1.1);
    for (let i = 0; i < n; i++) {
      const a = at(i / n, 0);
      const b = at((i + 1) / n, 0);
      const a1 = at(i / n, 1.5);
      const b1 = at((i + 1) / n, 1.5);
      const up = norm(a[1] - b[1], b[0] - a[0], 0);
      const dn: P3 = [-up[0], -up[1], 0];
      const T = 0.45;
      const f = { surf: 'greenSteel' as const, drip: 0.6 };
      k.quad(
        'solid',
        [a1[0], a1[1], Z + T],
        [b1[0], b1[1], Z + T],
        [b[0], b[1], Z + T],
        [a[0], a[1], Z + T],
        [0, 0, 1],
        f,
      );
      k.quad(
        'solid',
        [b1[0], b1[1], Z - T],
        [a1[0], a1[1], Z - T],
        [a[0], a[1], Z - T],
        [b[0], b[1], Z - T],
        [0, 0, -1],
        f,
      );
      k.quad(
        'solid',
        [a[0], a[1], Z + T],
        [b[0], b[1], Z + T],
        [b[0], b[1], Z - T],
        [a[0], a[1], Z - T],
        up,
        f,
      );
      k.quad(
        'solid',
        [a1[0], a1[1], Z - T],
        [b1[0], b1[1], Z - T],
        [b1[0], b1[1], Z + T],
        [a1[0], a1[1], Z + T],
        dn,
        { ...f, ao: [0.6, 0.6] },
      );
      if (i % 2 === 0) {
        k.box('greenSteel', a[0], a[1], Z, 0.4, y - 1.4 - a[1], 0.4);
        k.box('greenSteel', a[0], a[1] - 0.7, z, 0.3, 0.3, w - 2.4, {}, '');
      }
    }
    for (let i = 0; i <= 6; i++) {
      const X = x0 + 4 + ((L - 8) * i) / 6;
      k.box('champagneAluminium', X, y, z + s * (H - 0.2), 0.8, 1.7, 0.8);
      k.lathe(
        'greenSteel',
        X,
        z + s * (H - 0.2),
        [
          [0.14, y + 1.7],
          [0.07, y + 4.2],
          [0.16, y + 4.3],
        ],
        8,
      );
      globe(k, X, y + 4.62, z + s * (H - 0.2), 0.36);
      E.push({ p: [X, y + 4.4, z + s * (H - 0.2)], c: [1, 0.64, 0.32], power: 55, r: 2.4 });
      halos.push([X, y + 4.62, z + s * (H - 0.2)]);
    }
  }
  for (const s of [-1, 1]) {
    k.box('tealEnamel', cx, y, z + s * (H - 3.6), 12, 0.5, 1.6);
    for (let i = 0; i < 4; i++) {
      k.lathe(
        'bronze',
        cx - 5 + i * 3.33,
        z + s * (H - 3.6),
        [
          [0.1, y + 0.5],
          [0.1, y + 3.4],
        ],
        8,
      );
    }
    k.box('greenSteel', cx, y + 3.4, z + s * (H - 3.4), 13, 0.22, 3, {}, '');
    k.box('bronze', cx, y + 3.62, z + s * (H - 2.1), 13, 0.4, 0.12, {}, '');
    k.flat(
      'lamp',
      cx - 5.6,
      z + s * (H - 3.5) - 0.12,
      cx + 5.6,
      z + s * (H - 3.5) + 0.12,
      y + 3.39,
      { relief: 1 },
      false,
    );
    E.push({ p: [cx, y + 3, z + s * (H - 3)], c: [1, 0.66, 0.34], power: 40, r: 3 });
  }
  return E;
}
