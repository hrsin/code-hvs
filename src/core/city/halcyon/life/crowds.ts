import type { Foot } from '../city/sectors';
import type { Rng } from '../engine/rng';
import type { Spot } from '../city/plan';
import {
  along,
  type Crowd,
  lengthOf,
  type Loop,
  mingle,
  nest,
  off,
  type Post,
  type Stander,
} from './walks';
import { HERALD } from '../city/marks/skyline';
import { PLATFORMS } from './aloft/monorail';
import { station } from './station-crowd';
import { pylons } from '../city/metro-way';
import { TREE } from '../city/marks/tree';
import { BLOCK_HALF } from '../city/outskirts';
import { DECK } from '../city/marks/deck/plan';
import { RIVER } from '../city/corridors';
import { atMouth, QUAY_Y } from '../city/river-plan';
import { clearOf, PAVED, pavement, ring } from './pavements';

/** Sky bridges with pavements: height, where along the canyon, width (city/block.ts builds them). */
export const BRIDGES = [
  { y: 64, z: -14, w: 13 },
  { y: 212, z: 392, w: 13 },
  { y: 104, z: -298, w: 12 },
  { y: 42, z: -512, w: 12 },
  { y: 150, z: -725, w: 14 },
] as const;

/** The metro's pylons that stand on the avenue's pavements (the others keep to the median and the roads). */
const BENT_FEET = pylons()
  .singles.filter((p) => Math.abs(p.x) > 38 && Math.abs(p.x) < 60)
  .map(({ x, z }) => [x, z, 2, 2] as const);

/** Ground covered by landmarks that the plan of towers does not know. */
const PLACES: readonly Foot[] = (
  [
    [-318, -231, 42, 42],
    [260, 120, 16, 16],
    [242, 165, 8, 22], // the black tower, and the deck with its legs
    [60, 600, 13, 26],
    [-165, 860, 42, 42],
    [-61, 875, 17, 27],
    [-60, -1147, 18, 14], // Ledger Tower, Ivory Tower and its porch, a low hall
    [58, 392, 11, 12],
    [60, -14, 9, 9], // piers of two bridges
    [0, 1276, 32, 32], // where the monorail turns
    ...BENT_FEET, // and its pylons on the pavements
  ] as const
).map(([x, z, w, d]) => ({ x, z, w, d, turn: 0 }));

/**
 * Who is out tonight, and where. The canyon is the busiest; blocks elsewhere get walkers only where the visit passes over them.
 * `near` gives the distance from a place to the camera's route, `posts` whatever stands on the canyon's pavements. `node tools/walkers.mjs`
 * checks that all of them keep clear of the city and of one another.
 */
export function crowds(
  rng: Rng,
  towers: readonly Spot[],
  feet: readonly Foot[],
  near: (x: number, z: number) => number,
  posts: readonly Post[],
): Crowd[] {
  const out: Crowd[] = [];
  const add = (loops: Loop[], reach: number, standing: Stander[] = []): void => {
    out.push({ loops, standing, reach });
  };
  const clear = clearOf([...feet, ...PLACES]);
  const beside = clearOf([...feet, ...PLACES, { x: 0, z: -535, w: 69, d: 2230, turn: 0 }]); // blocks along the canyon leave its pavement to the canyon's own crowd
  /** Ways that lie across one laid before are left out. */
  const kept: Loop[] = [];
  const alone = (l: Loop): boolean => {
    const mx = (l.x0 + l.x1) / 2;
    const mz = (l.z0 + l.z1) / 2;
    const by = kept.filter((o) => Math.hypot((o.x0 + o.x1) / 2 - mx, (o.z0 + o.z1) / 2 - mz) < 90);
    for (let m = 0, L = lengthOf(l); m < L; m++) {
      const q = along(l, m);
      if (by.some((o) => off(o, q.x, q.z) < 0.8)) return false;
    }
    kept.push(l);
    return true;
  };
  // the hand-built corner: broad pavements in front of the shops, the cross street, the crossing, and guests on a roof
  const east = [
    ...nest(49.5, 5, 49.5, 101, PAVED, [
      [2.5, 17],
      [1.5, 16],
      [0.55, 11],
    ]),
    ...nest(49.5, 157, 49.5, 226, PAVED, [
      [2.5, 13],
      [1.5, 12],
      [0.55, 8],
    ]),
  ];
  const west = [
    ...nest(-47.45, 4, -47.45, 226, PAVED, [[0.55, 38]]),
    ...nest(-52.4, 7, -52.4, 64, PAVED, [
      [2.2, 12],
      [1.2, 10],
    ]),
    ...nest(-52.4, 129, -52.4, 224, PAVED, [
      [2.2, 14],
      [1.2, 12],
    ]),
  ];
  const cross = nest(51, 112, 147, 112, PAVED, [
    [1.9, 20],
    [0.9, 18],
  ]);
  const over = nest(-36, 108, 36, 108, 0.03, [[1.1, 13]]);
  add([...east, ...west, ...cross, ...over], 380, [
    ...mingle(rng, 22, [42.4, 3, 45.9, 103], PAVED, posts, east),
    ...mingle(rng, 14, [42.4, 155, 45.9, 228], PAVED, posts, east),
    ...mingle(rng, 26, [-45.9, 3, -42.4, 228], PAVED, posts, west),
    ...ROOF,
  ]);
  // the rest of the canyon, in lengths, as far as it is open; it empties a little away from the middle of town
  for (let z = -2700; z < 1400; z += 145) {
    if ((z + 145 > 0 && z < 230) || Math.abs(z + 72 - HERALD.at[2]) < 190) continue;
    const n = Math.abs(z) < 900 ? 48 : 26;
    const sides = [-1, 1].map((s) => pavement(rng, s, z, z + 145, n, posts, clear));
    add(
      [
        ...sides.flatMap((p) => p.loops),
        ...[-1, 1].flatMap((s) =>
          nest(s * 36, z + 60, s * 6, z + 60, 0.02, [[0.7, 3]]).flatMap(clear),
        ),
      ],
      330,
      sides.flatMap((p) => p.standing),
    );
  }
  // along the parapet of each bridge; its shelter fills the rest of the pavement
  for (const b of BRIDGES) {
    add(
      [-1, 1].flatMap((s) => {
        const z = b.z + s * (b.w / 2 - 1.76);
        return nest(-51, z, 51, z, b.y, [[0.45, 22]]);
      }),
      420,
    );
  }
  for (const p of PLATFORMS) {
    const c = Math.cos(p.turn);
    const q = Math.sin(p.turn);
    // laid out as if the platform ran along z, then turned with it
    const put = (x: number, z: number) => ({ x: p.x + x * c + z * q, z: p.z - x * q + z * c });
    const loops = [-1, 1].flatMap((s) => nest(s * 3.05, -25, s * 3.05, 25, p.y, [[0.6, 7]]));
    // some wait at the edge, looking out for the train, others by the benches
    const standing = [-1, 1].flatMap((s) => [
      ...mingle(
        rng,
        5,
        [Math.min(s * 4.42, s * 4.6), -26, Math.max(s * 4.42, s * 4.6), 26],
        p.y,
        [],
        loops,
        (s * Math.PI) / 2,
      ),
      ...mingle(
        rng,
        4,
        [Math.min(s * 1.25, s * 1.7), -25, Math.max(s * 1.25, s * 1.7), 25],
        p.y,
        [],
        loops,
      ),
    ]);
    add(
      loops.map((l) => {
        const [u, v] = [put(l.x0, l.z0), put(l.x1, l.z1)];
        return { ...l, x0: u.x, z0: u.z, x1: v.x, z1: v.z };
      }),
      380,
      standing.map((o) => ({ ...o, ...put(o.x, o.z), face: o.face + p.turn })),
    );
  }
  {
    const [loops, standing] = station(rng);
    add(loops, 420, standing);
  }
  const [hx, , hz] = HERALD.at;
  add(
    [
      ...ring(
        hx,
        hz,
        1.65,
        65.5,
        16,
        [[1, 5]],
        // not across the portals
        (a) => Math.abs(Math.sin(a)) < 0.35,
        Math.PI / 16,
        0.38,
      ),
      // along the river's quay, between the lamps and the trees, and not where a bridge or the canal cuts it
      ...ring(
        hx,
        hz,
        QUAY_Y,
        RIVER.outer + 4.4,
        16,
        [[1, 8]],
        (a) => Math.abs(Math.sin(2 * a)) > 0.9 || atMouth(a, 24),
      )
        .flatMap(clear)
        .filter(alone),
    ],
    460,
  );
  add(ring(TREE.at[0], TREE.at[2], 0.12, 37, 9, [[1.1, 5]], undefined, 0.17, 0.34), 300);
  // blocks under the route, a handful to each side, round the lamps and trees at the kerb
  const cells = new Map<string, Loop[]>();
  const K = BLOCK_HALF - 2.2;
  const E = BLOCK_HALF - 5.6;
  towers.forEach((t, i) => {
    if (near(t.x, t.z) > 230 || rng.chance(0.2)) return;
    const y = 0.12 * (0.62 + ((i * 7) % 11) * 0.034);
    const c = Math.cos(t.turn);
    const s = Math.sin(t.turn);
    const p = (a: number, b: number): [number, number] => [
      t.x + a * c + b * s,
      t.z - a * s + b * c,
    ];
    const key = `${Math.floor(t.x / 260)} ${Math.floor(t.z / 260)}`;
    const list = cells.get(key) ?? [];
    cells.set(key, list);
    for (const [a, b, d, e] of [
      [-E, -K, E, -K],
      [K, -E, K, E],
      [E, K, -E, K],
      [-K, E, -K, -E],
    ] as const) {
      list.push(
        ...nest(...p(a, b), ...p(d, e), y, [[1.32, rng.int(5, 12)]])
          .flatMap(beside)
          .filter(alone),
      );
    }
  });
  for (const list of cells.values()) add(list, 260);
  // the crew on the workshop deck: two at the bench, one by the cart with the readings
  const [X, Y, Z] = DECK.at;
  const hand = (x: number, z: number, face: number): Stander => ({
    x: X + x,
    z: Z + z,
    y: Y,
    face,
    overalls: true,
  });
  add([], 170, [hand(-7.7, -10.35, Math.PI), hand(1.3, -10.3, Math.PI), hand(4.4, 5.3, -2.2)]);
  return out;
}

/** Guests of a small party on the roof across from the corner, in the clear between its tanks and planters. */
const ROOF: readonly Stander[] = (
  [
    [-91, 97, 3],
    [-91, 105, 3],
    [-98, 103, 2],
    [-85, 109, 2],
    [-98, 111, 1],
  ] as const
).flatMap(([x, z, n]) =>
  Array.from({ length: n }, (_, i) => {
    const a = x + (i / n) * Math.PI * 2;
    return { x: x + Math.sin(a) * 0.5, z: z + Math.cos(a) * 0.5, y: 94.35, face: a + Math.PI };
  }),
);
