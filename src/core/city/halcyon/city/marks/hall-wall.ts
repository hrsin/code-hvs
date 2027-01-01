import type { Rng } from '../../engine/rng';
import { face, tube } from '../form-parts';
import type { Kit, P3 } from '../kit';
import { PLATFORM, Y } from '../metro-station';
import { globe } from '../street';
import { around, GAP, ROOM } from './hall-plan';
import { clock } from './portal';

const { r: R, foot: FOOT, rise, floor, gallery } = ROOM;
const DECK = Y + PLATFORM;
/** Bays of wall on each side, between the two openings. */
export const BAYS = 10;
export const BAY = (Math.PI - 2 * GAP) / BAYS;

/** One bay of wall: shops below, the gallery, and a tall window of warm glass between brass bars. It looks inward. */
export function bay(k: Kit, a: number): void {
  const undo = k.at(0, 0, 0, a);
  const half = R * Math.tan(BAY / 2);
  const z = R * Math.cos(BAY / 2) + 0.35;
  const pane = (x0: number, x1: number, y0: number, y1: number, light: number, d = 0): void =>
    k.wall(light ? 'lamp' : 'solid', [x1, y0, z - d], [-1, 0, 0], [0, 0, -1], x1 - x0, y1 - y0, {
      surf: 'smoked',
      relief: light,
      drip: 1,
      base: 0,
      lamps: light ? 0 : 3.2,
    });
  pane(-half, half, floor, 14, 0);
  pane(-half + 2, half - 2, floor + 0.6, 9, 13, 0.06);
  for (const x of [-half + 2, -1.6, 1.6, half - 2])
    k.box('brass', x, floor, z - 0.2, 0.3, 8.2, 0.4);
  k.box('brass', 0, 9, z - 0.3, half * 2 - 3, 0.5, 0.8, {}, '');
  // the gallery's floor and rail
  const inner = gallery * Math.tan(BAY / 2);
  const deck = (y: number, up: boolean): void => {
    const c: P3[] = [
      [-half, y, z],
      [half, y, z],
      [inner, y, gallery],
      [-inner, y, gallery],
    ];
    face(k, c[0]!, c[1]!, c[2]!, c[3]!, [0, up ? 1 : -1, 0], {
      surf: up ? 'pavers' : 'galvanised',
      ao: up ? [1, 1] : [0.7, 0.7],
    });
  };
  deck(DECK, true);
  deck(DECK - 1.3, false);
  k.wall('solid', [inner, DECK - 1.3, gallery], [-1, 0, 0], [0, 0, -1], inner * 2, 1.5, {
    surf: 'brass',
  });
  k.wall('lamp', [inner, DECK - 1.55, gallery + 0.1], [-1, 0, 0], [0, 0, -1], inner * 2, 0.22, {
    relief: 14,
  });
  k.box('brass', 0, DECK + 1.05, gallery + 0.2, inner * 2, 0.12, 0.16, {}, '');
  for (let x = -inner + 0.7; x < inner; x += 1.5) {
    k.box('blackSteel', x, DECK, gallery + 0.2, 0.08, 1.05, 0.08, {}, 'tb');
  }
  pane(-half, half, 14, DECK, 0);
  // doors off the gallery, then the great window
  pane(-half, half, DECK, FOOT, 0);
  pane(-half + 2.2, half - 2.2, DECK + 0.2, DECK + 4.4, 13, 0.06);
  const [y0, y1] = [32, FOOT - 5];
  pane(-half + 1.9, half - 1.9, y0, y1, 13, 0.06);
  for (const x of [-half + 1.9, -2.2, 0, 2.2, half - 1.9]) {
    k.box(
      'brass',
      x,
      y0 - 0.6,
      z - 0.3,
      x ? 0.28 : 0.5,
      y1 - y0 + 1.6 + (x ? 0 : 2),
      0.55,
      {},
      'b',
    );
  }
  for (let y = y0; y <= y1 + 0.1; y += (y1 - y0) / 6) {
    k.box('brass', 0, y - 0.15, z - 0.24, half * 2 - 3.6, 0.3, 0.4, {}, '');
  }
  // a fan at its head
  for (let i = -3; i <= 3; i++) {
    const t = i * 0.36;
    tube(
      k,
      [0, y1 - 9.5, z - 0.3],
      [
        Math.sin(t) * Math.min(9.5, 4.2 / Math.max(0.1, Math.abs(Math.sin(t)))),
        y1 - 9.5 + Math.cos(t) * Math.min(9.5, 4.2 / Math.max(0.1, Math.abs(Math.sin(t)))),
        z - 0.3,
      ],
      0.14,
      'brass',
      4,
    );
  }
  undo();
}

/** A rib of black steel edged with brass, from the concourse up the wall and over the dome to its ring. */
export function rib(k: Kit, a: number, end: boolean): void {
  const undo = k.at(0, 0, 0, a);
  const d = end ? 2.6 : 1.7;
  const z = R - d / 2 + 0.3;
  k.box('blackSteel', 0, floor, z, 2, FOOT - floor, d, { base: 0 }, 'bs');
  k.box('brass', 0, floor, z - d / 2 - 0.1, 0.5, FOOT - floor, 0.24, {}, 'bs');
  k.box('brass', 0, FOOT - 3, z - 0.2, 2.5, 1.2, d + 0.5, {}, 's');
  k.box('brass', 0, FOOT, z - 0.3, 3, 0.8, d + 0.9, {}, 's');
  globe(k, 0, FOOT - 5.4, z - d / 2 - 0.9, 0.75, 14);
  k.box('brass', 0, FOOT - 6.4, z - d / 2 - 0.6, 0.3, 0.3, 1.2, {}, '');
  const p = (t: number, in1: number): readonly [number, number] => {
    const q = (t * Math.PI) / 2;
    return [(R - in1) * Math.cos(q), FOOT + (rise - in1 * 0.8) * Math.sin(q)];
  };
  const n = 9;
  const last = 0.86;
  for (let i = 0; i < n; i++) {
    const [t0, t1] = [(i / n) * last, ((i + 1) / n) * last];
    const [a0, a1, b0, b1] = [p(t0, 0), p(t1, 0), p(t0, 1.3), p(t1, 1.3)];
    const w = (t: number): number => 0.8 - 0.45 * t;
    const c = (q: readonly [number, number], x: number): P3 => [x, q[1], q[0]];
    face(k, c(b0, -w(t0)), c(b0, w(t0)), c(b1, w(t1)), c(b1, -w(t1)), [0, -0.5, -1], {
      surf: 'brass',
    });
    for (const e of [-1, 1]) {
      face(k, c(a0, e * w(t0)), c(b0, e * w(t0)), c(b1, e * w(t1)), c(a1, e * w(t1)), [e, 0, 0], {
        surf: 'blackSteel',
      });
    }
  }
  undo();
}

/** The wall over an opening, with a clock that looks down the hall. */
export function lintel(k: Kit, side: number): void {
  const undo = k.at(0, 0, 0, side);
  const z = R * Math.cos(GAP);
  const w = R * Math.sin(GAP) + 0.3;
  const [half, spring] = [12.8, 52];
  const n = 14;
  const y = (x: number): number => spring + Math.sqrt(Math.max(0, half * half - x * x));
  for (let i = 0; i < n; i++) {
    const [p, q] = [-half + (2 * half * i) / n, -half + (2 * half * (i + 1)) / n];
    face(k, [p, y(p), z], [q, y(q), z], [q, FOOT + 1, z], [p, FOOT + 1, z], [0, 0, -1], {
      surf: 'smoked',
    });
  }
  for (const e of [-1, 1]) {
    face(
      k,
      [e * half, floor, z],
      [e * w, floor, z],
      [e * w, FOOT + 1, z],
      [e * half, FOOT + 1, z],
      [0, 0, -1],
      {
        surf: 'smoked',
      },
    );
  }
  undo();
  const turn = k.at(0, 0, 0, side + Math.PI);
  clock(k, 0, FOOT - 1.6, -z + 0.9, 4.6, 13);
  turn();
}

/** Deep teal enamel, set with small lamps as stars. */
export function dome(k: Kit, rng: Rng): void {
  const n = 12;
  const line = Array.from({ length: n + 1 }, (_, i) => {
    const q = ((1 - i / n) * 0.9 * Math.PI) / 2;
    return [(R + 0.4) * Math.cos(q), FOOT + rise * Math.sin(q)] as const;
  });
  k.lathe('tealEnamel', 0, 0, line, 44, { drip: 50, base: 50 });
  for (let i = 0; i < 190; i++) {
    const q = (rng.range(0.06, 0.84) * Math.PI) / 2;
    const a = rng.range(0, Math.PI * 2);
    const s = rng.chance(0.15) ? 0.3 : 0.15;
    const [x, y, z] = around(R * Math.cos(q) - 0.3, FOOT + (rise - 0.3) * Math.sin(q), a);
    k.box('darkSteel', x, y, z, s, s, s, { relief: 14 }, 't', 'lamp');
  }
  // the ring at the crown, and the light above it
  const top = FOOT + rise * Math.sin((0.86 * Math.PI) / 2);
  const r = R * Math.cos((0.86 * Math.PI) / 2);
  k.lathe(
    'brass',
    0,
    0,
    [
      [r + 0.6, top - 1],
      [r - 0.8, top - 1.8],
      [r - 1.4, top - 0.6],
    ]
      .map(([a, b]) => [a!, b!] as const)
      .reverse(),
    32,
  );
  k.lathe(
    'darkSteel',
    0,
    0,
    [
      [r, top + 0.4],
      [0.1, top + 0.6],
    ],
    32,
    { relief: 13 },
    true,
    'lamp',
  );
}
