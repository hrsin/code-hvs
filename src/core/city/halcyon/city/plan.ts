import type { Rng } from '../engine/rng';
import type { Surf } from './surfaces';
import type { SKINS } from './skins';
import { dome, sunburst } from './designs';
import type { Design } from './design-parts';
import { chevron, organ, sail, streamline } from './designs2';
import { vault } from './designs3';
import { bullet, drums, spire } from './designs4';
import { bud, needle, twist } from './heights';
import { hill, shell } from './heights3';
import { lattice, pair, waist } from './heights2';
import { flats, hall } from './lows';
import { cinema, shoulders } from './lows4';
import { IVORY } from './marks/skyline';
import { CATHEDRAL } from './marks/cathedral';
import { bathhouse, station, substation } from './lows2';
import { hotel, school, warehouse } from './lows3';
import { arch, cliff, slabs, spiral } from './terraces';
import { court, pagoda } from './terraces2';
import { market, tenement } from './terraces3';
import { buttress, plates, pyramid } from './works';
import { turbine, wedge } from './works3';
import { cage, heap, silos } from './works2';
import { toRiver } from './corridors';
import { quayside } from './river-houses';
import { onShore } from './river-plan';

/** The four parts of the city. Each has its own towers and its own low buildings. */
export type Area = 'canyon' | 'works' | 'terraces' | 'heights';
export interface Kind {
  f: Design;
  skin: keyof typeof SKINS;
  crown: Surf;
  w: number;
  d: number;
  h: number;
  mast: boolean;
  area: Area;
}
export interface Spot {
  x: number;
  z: number;
  turn: number;
  sx: number;
  sy: number;
  kind: number;
}
const kind =
  (area: Area) =>
  (
    f: Design,
    skin: Kind['skin'],
    crown: Surf,
    w: number,
    h: number,
    mast = false,
    d = w * 0.94,
  ): Kind => ({ f, skin, crown, w, d, h, mast, area });
const C = kind('canyon');
const W = kind('works');
const T = kind('terraces');
const G = kind('heights');

export const TOWERS: Kind[] = [
  C(sunburst, 'gilt', 'bronze', 60, 380, true),
  C(sunburst, 'onyx', 'brass', 52, 300),
  C(dome, 'chrome', 'copper', 56, 340, true),
  C(dome, 'copper', 'verdigris', 46, 250),
  C(streamline, 'stream', 'galvanised', 62, 260),
  C(streamline, 'rose', 'copper', 50, 330),
  C(organ, 'graphite', 'copper', 62, 420),
  C(chevron, 'copper', 'bronze', 64, 340),
  C(chevron, 'onyx', 'copper', 58, 240),
  C(sail, 'gilt', 'bronze', 48, 360),
  C(sail, 'graphite', 'galvanised', 44, 440),
  C(vault, 'chrome', 'verdigris', 60, 300),
  C(drums, 'stream', 'galvanised', 58, 320, true),
  C(drums, 'onyx', 'copper', 60, 400),
  C(bullet, 'gilt', 'copper', 56, 300, true),
  C(spire, 'chrome', 'verdigris', 56, 400),
  W(pyramid, 'foundry', 'heatTitanium', 68, 180),
  W(buttress, 'foundry', 'heatTitanium', 60, 270),
  W(plates, 'foundry', 'heatTitanium', 62, 300),
  W(turbine, 'foundry', 'heatTitanium', 62, 290),
  W(heap, 'foundry', 'heatTitanium', 58, 250),
  W(cage, 'black', 'heatTitanium', 56, 340),
  W(silos, 'foundry', 'heatTitanium', 66, 210),
  W(wedge, 'black', 'heatTitanium', 58, 260),
  T(arch, 'champagne', 'copper', 72, 330, false, 58),
  T(cliff, 'blush', 'copper', 62, 250),
  T(slabs, 'champagne', 'copper', 60, 310),
  T(spiral, 'lagoon', 'brass', 58, 300),
  T(court, 'jade', 'copper', 66, 230),
  T(pagoda, 'blush', 'copper', 56, 340),
  T(tenement, 'rose', 'copper', 60, 220),
  T(market, 'blush', 'copper', 64, 260),
  G(bud, 'leafy', 'gold', 60, 330),
  G(twist, 'pearl', 'gold', 52, 380),
  G(needle, 'leafy', 'gold', 66, 460),
  G(lattice, 'pearl', 'gold', 60, 340),
  G(waist, 'leafy', 'gold', 58, 290),
  G(pair, 'pearl', 'gold', 64, 400),
  G(hill, 'leafy', 'gold', 62, 250),
  G(shell, 'pearl', 'gold', 62, 300),
];
export const LOWS: Kind[] = [
  C(flats, 'umber', 'bronze', 40, 84, false, 42),
  C(hall, 'gilt', 'verdigris', 34, 46, false, 56),
  C(hall, 'chrome', 'copper', 30, 60, false, 48),
  C(cinema, 'stream', 'copper', 38, 58, false, 44),
  C(cinema, 'rose', 'brass', 36, 96, false, 40),
  C(shoulders, 'graphite', 'verdigris', 40, 104, false, 40),
  C(station, 'chrome', 'verdigris', 42, 66, false, 48),
  C(hotel, 'chrome', 'bronze', 40, 92, false, 40),
  W(warehouse, 'foundry', 'heatTitanium', 42, 34, false, 46),
  W(substation, 'foundry', 'copper', 38, 48, false, 40),
  W(flats, 'titanium', 'bronze', 36, 96, false, 40),
  W(shoulders, 'foundry', 'galvanised', 36, 74, false, 38),
  T(flats, 'blush', 'copper', 38, 86, false, 40),
  T(school, 'champagne', 'copper', 44, 44, false, 42),
  T(bathhouse, 'lagoon', 'verdigris', 42, 58, false, 42),
  T(hall, 'jade', 'copper', 34, 46, false, 52),
  G(cinema, 'pearl', 'gold', 38, 56, false, 42),
  G(bathhouse, 'pearl', 'gold', 40, 60, false, 40),
  G(hotel, 'leafy', 'gold', 40, 78, false, 40),
  G(station, 'pearl', 'gold', 40, 56, false, 46),
];
/** For each kind the first one of the same design, whatever part of the city it comes from. */
const firsts = (kinds: readonly Kind[]): number[] =>
  kinds.map((K) => kinds.findIndex((o) => o.f === K.f));

/**
 * The same buildings in the same places, but each design in one skin: a quarter fewer shapes to make and to draw, and the skyline
 * keeps its outline. A building keeps its height in metres, so it still clears the camera's route.
 */
export function plainer(list: readonly Spot[], kinds: readonly Kind[]): Spot[] {
  const first = firsts(kinds);
  return list.map((s) => {
    const kind = first[s.kind]!;
    const was = kinds[s.kind]!;
    const now = kinds[kind]!;
    return {
      ...s,
      kind,
      sy: (s.sy * was.h) / now.h,
      sx: Math.min(s.sx, (s.sx * Math.max(was.w, was.d)) / Math.max(now.w, now.d)),
    };
  });
}

/** Which part of the city a place belongs to. Neighbours mix over several blocks, so no border shows. */
export function areaAt(x: number, z: number, roll: number): Area {
  const wave = 60 * Math.sin(z / 260 + 1) + 40 * Math.sin(x / 190 + z / 340);
  const blur = (roll - 0.5) * 210;
  if (z + wave + blur < -640) {
    return Math.abs(x) < 105 && z > -1300 ? (roll < 0.5 ? 'canyon' : 'heights') : 'heights';
  }
  const across = x + wave * 0.6 + blur;
  return across > 205 ? 'works' : across < -205 ? 'terraces' : 'canyon';
}

const ease = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Bends the block grid into curving boulevards. The canyon's own frontage stays straight. Also returns the local turn. */
export function bend(x: number, z: number): { x: number; z: number; turn: number } {
  const k = ease(150, 700, Math.abs(x));
  const s = x > 0 ? 0 : 2.1;
  const a = z / 330 + s;
  return {
    x: x + k * 78 * Math.sin(a),
    z: z + k * 96 * Math.sin(x / 290 + 0.8),
    turn: k * 0.23 * Math.cos(a),
  };
}
/** The designs of each part that stand well among strangers. Every street has guests from the other parts, so the city reads as one place that grew, not as four put side by side; the avenue the camera flies down has the most. */
const GUESTS: Record<Area, readonly Design[]> = {
  canyon: [sunburst, dome, organ, sail, spire, bullet, drums, streamline],
  works: [turbine, cage, plates, wedge],
  terraces: [pagoda, spiral, slabs, court],
  heights: [twist, bud, lattice, shell, waist, pair],
};
const whole = (v: number): number => v - Math.floor(v);
function guestAt(x: number, z: number, home: Area): Area {
  const a = whole(Math.sin(x * 0.0713 + z * 0.0391) * 43758.5453);
  const b = whole(Math.sin(x * 0.0297 - z * 0.0831 + 2) * 24634.6345);
  const share = Math.abs(x) < 330 ? 0.56 : 0.3;
  if (
    a > share ||
    (Math.abs(x) < 130 &&
      Math.abs(z + 1500) <
        330) /* lanes part about the Herald's tower there and need slim neighbours */
  ) {
    return home;
  }
  const others = (['canyon', 'heights', 'terraces', 'heights', 'works', 'canyon'] as const).filter(
    (q) => q !== home,
  );
  return others[Math.floor(b * others.length)]!;
}
/** Metres. Cross-street traffic flies between these two heights, so neither may be raised without moving the lanes. */
export const LOW_TOP = 122;
export const TOWER_TOP = 550;
export const ROW = 106;
export const ROW0 = 76;
export const COL = 106;
export const FRONT = 90;
/** Half the width of the paved block round a tower (city/plots.ts). */
export const PLOT = 43;
/** Middle of the street between two rows, where traffic may fly. */
export const gapZ = (row: number): number => row * ROW + ROW0 + ROW / 2;

/** Ground owned by the landmarks: nothing generated may stand on it. */
export const PLOTS: readonly { x: number; z: number; r: number }[] = [
  { x: 97, z: 600, r: 56 },
  { x: 60, z: 648, r: 30 },
  { x: 262, z: 96, r: 30 },
  /* beside the lens at Skills */ { x: 94, z: -669, r: 22 },
  { x: 260, z: 166, r: 24 },
  { x: 150, z: -760, r: 44 },
  { x: -323.5, z: -231, r: 40 },
  { x: 0, z: -1500, r: 112 },
  { x: IVORY.x, z: IVORY.z, r: 44 },
  { x: -93, z: 1036, r: 26 },
  { x: CATHEDRAL.x, z: CATHEDRAL.z, r: 84 },
];
/** Tallest a building may stand at a place, so it clears the camera's route and every stop's view of its subject. */
export type Cap = (x: number, z: number, r: number) => number;
/** Towers chosen by hand because they frame a stop. The nearest block to each place takes the design named. */
const CHOSEN: readonly { x: number; z: number; f: Design; skin: Kind['skin'] }[] = [
  { x: -95, z: 930, f: dome, skin: 'chrome' },
  { x: -91, z: 811, f: sunburst, skin: 'gilt' },
  { x: -91, z: 706, f: spire, skin: 'chrome' },
  { x: 96, z: 819, f: twist, skin: 'pearl' },
  { x: 96, z: 706, f: lattice, skin: 'pearl' },
  { x: -91, z: 599, f: shell, skin: 'pearl' },
  { x: -91, z: 387, f: pagoda, skin: 'blush' },
  { x: 96, z: 387, f: waist, skin: 'leafy' },
  { x: 200, z: 930, f: bud, skin: 'leafy' },
];
const chosen = (x: number, z: number): number => {
  const c = CHOSEN.find((q) => Math.hypot(q.x - x, q.z - z) < 34);
  return c ? TOWERS.findIndex((K) => K.f === c.f && K.skin === c.skin) : -1;
};
/** Room kept clear for the hand-built corner, Foundry Avenue and the river. The metro takes its own afterwards (city/metro-clear.ts). */
const reserved = (x: number, z: number, r: number): boolean =>
  (x > -112 - r && x < 118 + r && z > -2 - r * 0.4 && z < 226 + r) ||
  (x > 0 && x < 520 && Math.abs(z - 130) < 22 + r) ||
  PLOTS.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + r * 0.8) ||
  toRiver(x, z) < r * 0.8;

/** Chooses which building stands where: a tower to each block, lower buildings crowding the gaps, transit halls in the canyon. */
export function layout(
  seed: Rng,
  cap: Cap = () => 1e9,
): { towers: Spot[]; lows: Spot[]; open: Spot[] } {
  const towers: Spot[] = [];
  const lows: Spot[] = [];
  const open: Spot[] = [];
  const quarter = () => rng.int(0, 3) * (Math.PI / 2);
  // every block draws from its own numbers, so changing one leaves the rest of the city as it was
  let rng = seed.fork(0);
  /** Of a few random candidates, takes the one whose nearest twin is farthest away. */
  const pick = (list: Spot[], kinds: readonly Kind[], x: number, z: number): number => {
    const home = areaAt(x, z, rng.next());
    const area = guestAt(x, z, home);
    const own = kinds.flatMap((K, i) =>
      K.area === area && (area === home || kinds !== TOWERS || GUESTS[area].includes(K.f))
        ? [i]
        : [],
    );
    let best = own[0]!;
    let far = -1;
    for (let i = 0; i < 10; i++) {
      const c = rng.pick(own);
      let near = 1e9;
      // twins share a design, whatever they are built of
      for (const s of list) {
        if (kinds[s.kind]!.f === kinds[c]!.f) {
          near = Math.min(near, (s.x - x) ** 2 + (s.z - z) ** 2);
        }
      }
      if (near > far) {
        far = near;
        best = c;
      }
    }
    return best;
  };
  for (const side of [-1, 1]) {
    for (let c = 0; c < 17; c++) {
      for (let r = -34; r <= 13; r++) {
        rng = seed.fork(1000 + (side > 0 ? 5000 : 0) + c * 100 + r + 40);
        const X = side * (FRONT + c * COL + (c ? rng.range(-9, 9) : rng.range(-1, 7)));
        const Z = r * ROW + ROW0 + rng.range(-7, 7);
        const p = bend(X, Z);
        const taken = reserved(p.x, p.z, 34) || onShore(p.x, p.z, PLOT, p.turn);
        let built = false;
        if (!taken && !rng.chance(c > 8 ? 0.45 : 0.1)) {
          // heights rise and fall in slow waves, so the skyline has hills and valleys rather than a level top
          const wave =
            0.86 + 0.3 * Math.sin(p.x / 410 + 1.3) * Math.sin(p.z / 520) + rng.range(-0.2, 0.2);
          const sx = rng.range(0.8, 1.04);
          const drawn = pick(towers, TOWERS, p.x, p.z);
          const kindId = chosen(p.x, p.z) >= 0 ? chosen(p.x, p.z) : drawn;
          const K = TOWERS[kindId]!;
          const want = Math.min(wave * (rng.chance(0.05) ? 1.35 : 1), TOWER_TOP / K.h);
          const sy = Math.min(want, cap(p.x, p.z, K.w * sx * 0.62) / (K.h * 1.22));
          const turn = p.turn + quarter();
          // squashed far below its design a tower looks like a stump, so the plot is left to the lower buildings
          if (sy > 0.5) {
            towers.push({ x: p.x, z: p.z, turn, sx, sy, kind: kindId });
            built = true;
          }
        }
        if (!taken && !built) open.push({ x: p.x, z: p.z, turn: p.turn, sx: 1, sy: 1, kind: 0 });
        // two or three low buildings to a block, reaching out towards the street
        for (const [dx, dz] of [
          [c ? -26 : -20, 53],
          [27, 53],
          [53, 6],
        ] as const) {
          if (rng.chance(0.13)) continue;
          const q = bend(X + side * dx, Z + dz + rng.range(-3, 3));
          // past the first few blocks only what fronts the canyon or rises above its neighbours is ever seen
          if ((c > 6 || r < -22) && c > 0 && rng.chance(0.62)) continue;
          if (reserved(q.x, q.z, 22) || onShore(q.x, q.z, 27, p.turn)) continue;
          const kindId = pick(lows, LOWS, q.x, q.z);
          const K = LOWS[kindId]!;
          const turn = p.turn + (K.d > 46 ? (dz > 20 ? Math.PI / 2 : 0) : quarter());
          const sx = rng.range(0.84, 1.02);
          const sy = Math.min(
            rng.range(0.62, 1.4),
            LOW_TOP / K.h,
            cap(q.x, q.z, K.w * sx * 0.62) / (K.h * 1.15),
          );
          if (sy > 0.4) lows.push({ x: q.x, z: q.z, turn, sx, sy, kind: kindId });
        }
      }
    }
  }
  for (let z = -560; z > -3300; z -= 285) {
    if (Math.abs(z + 1500) > 150) {
      lows.push({
        x: 0,
        z,
        turn: 0,
        sx: 0.8,
        sy: rng.range(0.9, 1.5),
        kind: rng.chance(0.5) ? 1 : 2,
      });
    }
  }
  rng = seed.fork(9000);
  quayside(rng, cap, LOWS, towers, lows, LOW_TOP, (x, z) => pick(lows, LOWS, x, z));
  return { towers, lows, open };
}
