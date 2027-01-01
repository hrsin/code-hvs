import { arc, beside, type Corner, eased, type Flat, rounded, teardrop } from './metro-path';

/**
 * Where the STARLINE runs. The main line goes up the middle of the canyon, through the Herald's tower and on to the Heights. Two
 * branches leave it between stations, at wyes: one east to the Works, one west to the Terraces. Trains keep to the right, so a branch
 * only ever turns off and joins again on its own side: the whole network is one closed way that never crosses itself
 * (life/aloft/timetable.ts). No three.js: the worker that plans the skyline reads it too.
 */

/** Metres from a line's middle to each of its two beams, which an island platform fits between. */
export const SIDE = 7;
/** The southern turning loop, and where the main line's own straight ends in the tower's halls. */
export const SOUTH = 1250;
/** Radius of the wyes, between the blocks on either side of a street. */
const WYE = 92;

/** The Herald's tower, and the hall in its foot (city/marks/hall.ts): the beams part round a round platform. */
export const HALL = { z: -1500, ring: 34, ease: 46, mouth: 62 } as const;

/** A branch: its middle line as corners, the block it goes round at its end, and where along x or z it stops. */
interface Branch {
  corners: readonly Corner[];
  about: Flat;
  easy: number;
  stops: readonly Flat[];
}
const WORKS: Branch = {
  corners: [
    [0, -402],
    [215, -402, 350],
    [385, -355, 350],
    [505, -358, 300],
    [640, -405.9],
  ],
  about: [758, -501],
  easy: 60,
  stops: [
    [300, -378],
    [600, -391.7],
  ],
};
const TERRACES: Branch = {
  corners: [
    [0, -827],
    [-468, -827, 100],
    [-408.8, -385, 600],
    [-408.8, -150, 250],
    [-418.4, -60],
  ],
  about: [-381, 57],
  easy: 64,
  stops: [
    [-250, -827],
    [-430, -535],
    [-414.2, -99],
  ],
};
const HEIGHTS: Branch = {
  corners: [
    [0, HALL.z - HALL.mouth],
    [0, -1992, 100],
    [230, -1992, 400],
    [420, -1957, 500],
    [520, -1958, 200],
    [616, -1983.5],
  ],
  about: [725, -2062],
  easy: 60,
  stops: [
    [0, -1790],
    [320, -1975],
    [579, -1973.7],
  ],
};

const A = WORKS.corners[0]![1];
const B = TERRACES.corners[0]![1];

/** The beams' part round the middle of the hall, east of it, going north. */
function round(): Flat[] {
  const { z, ring, ease } = HALL;
  const side = Math.sqrt((ring + ease) ** 2 - (SIDE + ease) ** 2);
  const a = Math.atan2(side, SIDE + ease);
  return [
    ...arc(SIDE + ease, z + side, ease, Math.PI, Math.PI + a),
    ...arc(0, z, ring, a, -a),
    ...arc(SIDE + ease, z - side, ease, Math.PI - a, Math.PI),
  ];
}
/** The bulb in which the trains turn at the southern end. */
function bulb(): Flat[] {
  const [r, ease] = [17, 30];
  const side = Math.sqrt((r + ease) ** 2 - (SIDE + ease) ** 2);
  const a = Math.atan2(side, SIDE + ease);
  const z = SOUTH + side;
  return [
    ...arc(-SIDE - ease, SOUTH, ease, 0, a),
    ...arc(0, z, r, Math.PI + a, -a),
    ...arc(SIDE + ease, SOUTH, ease, Math.PI - a, Math.PI),
  ];
}
/** Out along a branch from its first bend, round the block at its end, and back. */
function outAndBack({ corners, about, easy }: Branch, skip: (p: Flat) => boolean): Flat[] {
  const way = rounded(corners);
  const end = way[way.length - 1]!;
  const was = way[way.length - 2]!;
  const L = Math.hypot(end[0] - was[0], end[1] - was[1]);
  const off = (d: number): Flat[] => beside(way, d).filter((p) => !skip(p));
  return [
    ...off(SIDE),
    ...teardrop(end, [(end[0] - was[0]) / L, (end[1] - was[1]) / L], about, SIDE, easy),
    ...off(-SIDE).reverse(),
  ];
}
/** The main line's own beams past the two wyes: no train needs them on an ordinary day, for every one calls at the branches. */
export const PAST: readonly (readonly [Flat, Flat])[] = [
  [
    [SIDE, A + SIDE + WYE],
    [SIDE, A - SIDE - WYE],
  ],
  [
    [-SIDE, B - SIDE - WYE],
    [-SIDE, B + SIDE + WYE],
  ],
];
const west = ([x, z]: Flat): Flat => [-x, 2 * HALL.z - z];

/** The whole network as the trains go round it. */
export const NETWORK = eased(
  [
    [SIDE, SOUTH],
    ...arc(SIDE + WYE, A + SIDE + WYE, WYE, Math.PI, Math.PI * 1.5),
    ...outAndBack(WORKS, ([x]) => x < SIDE + WYE),
    ...arc(SIDE + WYE, A - SIDE - WYE, WYE, Math.PI / 2, Math.PI),
    ...round(),
    ...outAndBack(HEIGHTS, () => false),
    ...round().map(west),
    ...arc(-SIDE - WYE, B - SIDE - WYE, WYE, 0, Math.PI / 2),
    ...outAndBack(TERRACES, ([x]) => x > -SIDE - WYE),
    ...arc(-SIDE - WYE, B + SIDE + WYE, WYE, -Math.PI / 2, 0),
    ...bulb(),
  ],
  8192,
);

/** Where trains stop, which way the platform lies (0 along z), and whether it is the last of its line. */
export interface Stop {
  x: number;
  z: number;
  turn: number;
  last: boolean;
}
/** The middle line of each double stretch: the avenue on both sides of the tower, and the branches. */
export const MIDDLES: readonly (readonly Flat[])[] = [
  rounded([
    [0, SOUTH],
    [0, HALL.z + HALL.mouth],
  ]),
  ...[HEIGHTS, WORKS, TERRACES].map((b) => rounded(b.corners)),
];

/** A place on a branch's middle line, and the line's direction there. */
function stop(way: readonly Flat[], [x, z]: Flat, last: boolean): Stop {
  let k = 1;
  way.forEach((p, i) => {
    const d = (q: Flat): number => (q[0] - x) ** 2 + (q[1] - z) ** 2;
    if (i && d(p) < d(way[k]!)) k = i;
  });
  const [a, b] = [way[k - 1]!, way[k]!];
  return { x: b[0], z: b[1], turn: Math.atan2(b[0] - a[0], b[1] - a[1]), last };
}
/** The island platforms. The hall in the tower has a round one of its own. */
export const STATIONS: readonly Stop[] = [
  ...[985, 405, -175, -620, -1060].map((z) => ({ x: 0, z, turn: 0, last: false })),
  ...[HEIGHTS, WORKS, TERRACES].flatMap((b, i) =>
    b.stops.map((p, j) => stop(MIDDLES[i + 1]!, p, j === b.stops.length - 1)),
  ),
];

/** Steps of the network between two corners of its lane. */
const COARSE = 20;
/** The network's ground: nothing generated may stand on it (city/corridors.ts). */
export const METRO_LANE = {
  points: [...NETWORK.points.filter((_, i) => i % COARSE === 0), NETWORK.points[0]!],
  half: 5,
} as const;

const [WEST, EAST, FAR, NEAR] = [0, 1].flatMap((i) => {
  const v = METRO_LANE.points.map((p) => p[i]!);
  return [Math.min(...v), Math.max(...v)];
}) as [number, number, number, number];

/** Metres from the nearest beam to an upright block `w` by `d`, turned; negative where it runs over it. Infinity far from all of them. */
export function toBeams(x: number, z: number, turn: number, w: number, d: number): number {
  const reach = Math.hypot(w, d);
  let gap = Infinity;
  if (x < WEST - reach || x > EAST + reach || z < FAR - reach || z > NEAR + reach) return gap;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  for (let i = 0; i < NETWORK.points.length; i += 3) {
    const [px, pz] = NETWORK.points[i]!;
    const dx = px - x;
    const dz = pz - z;
    if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
    const u = Math.abs(dx * c - dz * s) - w / 2;
    const v = Math.abs(dx * s + dz * c) - d / 2;
    gap = Math.min(gap, Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(0, Math.max(u, v)));
  }
  return gap;
}
