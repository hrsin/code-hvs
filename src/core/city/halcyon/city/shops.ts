import type { Emitter } from '../engine/glow';
import type { Rng } from '../engine/rng';
import type { Post } from '../life/walks';
import type { Kit, P3 } from './kit';
import type { Surf } from './surfaces';

const FRAMES: Surf[] = [
  'tealEnamel',
  'bronze',
  'timber',
  'greenSteel',
  'brass',
  'satinAluminium',
  'canvasRed',
];
const CLOTH: Surf[] = ['canvasRed', 'canvasCream', 'greenSteel', 'tealEnamel'];
/** A stretch of building face at pavement level: start, length, and the way it looks out. `turn` 0 faces +z, a quarter turn faces +x. */
export interface Front {
  x: number;
  z: number;
  w: number;
  turn: number;
}

/** Fills a face with shops: each a proud frame round two lit display windows and a recessed door, with a fascia, and some with an awning. */
export function shopRow(k: Kit, f: Front, rng: Rng, y = 0.22): Emitter[] {
  const E: Emitter[] = [];
  const back = k.at(f.x, y, f.z, f.turn);
  const n = Math.max(1, Math.round(f.w / 9));
  const W = f.w / n;
  const c = Math.cos(f.turn);
  const s = Math.sin(f.turn);
  const world = (x: number, h: number, z: number): [number, number, number] => [
    f.x + x * c + z * s,
    y + h,
    f.z - x * s + z * c,
  ];
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * W - f.w / 2;
    const w = W - 0.5;
    const H = 4.3 + rng.range(0, 0.7);
    const D = 1.15;
    const frame = rng.pick(FRAMES);
    const door = rng.chance(0.5) ? -1 : 1;
    shop(k, x, w, H, D, frame, door, rng);
    if (rng.chance(0.6)) awning(k, x, w, H - 0.55, D, rng.pick(CLOTH));
    E.push({ p: world(x, 2.2, D + 1.4), c: [1, 0.68, 0.36], power: 30, r: 2.2, n: [s, 0, c] });
  }
  back();
  return E;
}

/** One pane that looks into a furnished, brightly lit room. The glass shader reads its seeds and brightness from the last four vertices. */
function pane(k: Kit, x0: number, x1: number, y0: number, y1: number, z: number, rng: Rng): void {
  k.quad('glass', [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], {
    seedA: rng.int(0, 255),
    seedB: rng.int(0, 255),
    relief: 0,
    lamps: rng.int(0, 390),
    base: 50,
    ao: [1, 0.85],
  });
  const q = k.bins.get('glass')!;
  for (let i = 1; i <= 4; i++) q.aux[q.aux.length - i * 4] = 255;
}

function shop(
  k: Kit,
  x: number,
  w: number,
  H: number,
  D: number,
  frame: Surf,
  door: number,
  rng: Rng,
): void {
  const L = x - w / 2;
  const R = x + w / 2;
  const sill = 0.55;
  const head = 3.25;
  const dw = 1.35;
  const dx = x + door * (w / 2 - 1.3);
  const f = { base: 0, drip: 0.2 };
  // side posts, stall riser, head and fascia
  for (const e of [L + 0.16, R - 0.16]) k.box(frame, e, 0, D / 2, 0.32, H, D, f);
  k.box('gunmetal', x, 0, D / 2 - 0.1, w - 0.6, sill, D - 0.2, f);
  k.box(frame, x, head, D / 2, w - 0.6, 0.22, D, {}, '');
  k.box(frame, x, head + 0.62, D / 2, w - 0.6, H - head - 0.62, D + 0.1, { drip: 0.1 }, '');
  k.box('bronze', x, H, D / 2, w + 0.1, 0.16, D + 0.3, {}, '');
  // a lit transom above the display: a thin line of light at every shopfront, seen from far above
  k.quad(
    'lamp',
    [L + 0.32, head + 0.22, D - 0.2],
    [R - 0.32, head + 0.22, D - 0.2],
    [R - 0.32, head + 0.62, D - 0.2],
    [L + 0.32, head + 0.62, D - 0.2],
    [0, 0, 1],
    { relief: 4 },
  );
  const a = door < 0 ? dx + dw / 2 + 0.12 : L + 0.32;
  const b = door < 0 ? R - 0.32 : dx - dw / 2 - 0.12;
  const m = (a + b) / 2;
  pane(k, a, m - 0.05, sill, head, D - 0.12, rng);
  pane(k, m + 0.05, b, sill, head, D - 0.12, rng);
  k.box(frame, m, sill, D - 0.1, 0.1, head - sill, 0.12);
  // door: kick plate, glass, pull
  k.box(frame, dx, 0.02, D * 0.4, dw, 0.75, 0.12, f);
  pane(k, dx - dw / 2 + 0.1, dx + dw / 2 - 0.1, 0.77, 2.5, D * 0.4 + 0.02, rng);
  k.box(frame, dx, 2.5, D * 0.4, dw, 0.75, 0.12);
  k.box('brass', dx + door * 0.45, 0.95, D * 0.4 + 0.1, 0.05, 0.6, 0.05, {}, '');
  for (const e of [-1, 1]) k.box(frame, dx + (e * (dw + 0.12)) / 2, 0, D / 2, 0.12, head, D, f);
}

/** Striped canvas on a slope with a hanging valance. */
function awning(k: Kit, x: number, w: number, y: number, z: number, cloth: Surf): void {
  const n = 9;
  const out = 2.1;
  const drop = 1.0;
  for (let i = 0; i < n; i++) {
    const a = x - w / 2 + (i / n) * w;
    const b = x - w / 2 + ((i + 1) / n) * w;
    const surf: Surf = i % 2 ? 'canvasCream' : cloth;
    const f = { surf };
    const up: P3 = [0, 0.9, 0.43];
    k.quad('solid', [a, y - drop, z + out], [b, y - drop, z + out], [b, y, z], [a, y, z], up, f);
    k.quad(
      'solid',
      [b, y - drop - 0.03, z + out],
      [a, y - drop - 0.03, z + out],
      [a, y - 0.03, z],
      [b, y - 0.03, z],
      [0, -0.9, -0.43],
      { ...f, ao: [0.8, 0.5] },
    );
    k.wall('solid', [a, y - drop - 0.35, z + out], [1, 0, 0], [0, 0, 1], b - a, 0.38, f);
  }
}

/** Things that stand about on a pavement: benches, bins, a paper kiosk, crates, a bus shelter. */
export function furnish(
  k: Kit,
  x: number,
  z0: number,
  z1: number,
  rng: Rng,
  posts: Post[],
  y = 0.22,
): void {
  for (let z = z0; z < z1; z += rng.range(6, 13)) {
    const kind = rng.int(0, 4);
    for (const [dz, r] of [
      [
        [-0.6, 0.42],
        [0.6, 0.42],
      ],
      [[0, 0.36]],
      [
        [0, 0.8],
        [1, 0.8],
        [2, 0.8],
      ],
      [[0, 1.05]],
      [[0, 0.2]],
    ][kind]!) {
      posts.push({ x, z: z + dz!, r: r! });
    }
    if (kind === 0) {
      k.box('timber', x, y + 0.42, z, 0.5, 0.07, 1.9, {}, '');
      k.box('timber', x + 0.24, y + 0.55, z, 0.06, 0.45, 1.9, {}, '');
      for (const e of [-0.8, 0.8]) k.box('darkSteel', x, y, z + e, 0.5, 0.42, 0.07);
    } else if (kind === 1) {
      k.lathe(
        'greenSteel',
        x,
        z,
        [
          [0.28, y],
          [0.33, y + 0.8],
          [0.36, y + 0.82],
          [0.36, y + 0.95],
          [0.12, y + 1.08],
        ],
        10,
      );
    } else if (kind === 2) {
      for (let i = 0; i < 4; i++) {
        k.box(
          rng.pick(['timber', 'canvasRed', 'galvanised'] as const),
          x + rng.range(-0.4, 0.4),
          y,
          z + i * 0.7,
          0.6,
          rng.range(0.4, 1.1),
          0.6,
          { base: 0 },
        );
      }
    } else if (kind === 3) {
      k.lathe(
        'tealEnamel',
        x,
        z,
        [
          [0.75, y],
          [0.75, y + 2.5],
          [1.0, y + 2.6],
          [1.0, y + 2.85],
          [0.5, y + 3.3],
          [0.08, y + 3.7],
        ],
        12,
        { base: 0 },
      );
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57;
        k.box(
          'canvasCream',
          x + Math.sin(a) * 0.72,
          y + 0.9,
          z + Math.cos(a) * 0.72,
          0.62,
          1.1,
          0.62,
          {},
          'b',
        );
      }
    } else {
      k.lathe(
        'canvasRed',
        x,
        z,
        [
          [0.13, y],
          [0.13, y + 0.55],
          [0.19, y + 0.58],
          [0.19, y + 0.68],
          [0.06, y + 0.85],
        ],
        10,
      );
    }
  }
}
