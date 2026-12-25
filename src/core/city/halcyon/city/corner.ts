import type { Spot } from './plan';
import { Rng } from '../engine/rng';
import { Kit } from './kit';
import { SKINS } from './skins';
import { block, cornice, dentils } from './parts';
import { dressRoof } from './roofs';
import type { SignSpec } from '../life/signs';
import type { Lane } from '../life/swarm';
import { CatmullRomCurve3, Vector3 } from 'three/webgpu';
import type { Vent } from '../life/steam';
import { DECK_VENTS } from './marks/deck/plan';
import { CATHEDRAL_VENTS } from './marks/cathedral';
import { LOWS } from './plan';

/** The two towers' neighbour across the canyon: a broad brick block with a garden on its roof. */
export function brickBlock(r: Rng): Kit {
  const h = new Kit();
  const H = 92;
  h.at(-77, 0, 96);
  const S = { ...SKINS.brick, lit: 1.5 };
  cornice(
    h,
    53,
    48,
    0,
    [
      [5.4, 0.3],
      [0.5, 0.7],
    ],
    'limestone',
    0,
  );
  block(h, 52, 47, 5.9, H * 0.62, S, 0, r);
  cornice(
    h,
    52,
    47,
    H * 0.62,
    [
      [0.4, 0.3],
      [0.7, 0.6],
    ],
    'limestoneTrim',
    2,
  );
  block(h, 52, 47, H * 0.62 + 1.1, H, S, 0, r);
  const y = cornice(
    h,
    52,
    47,
    H,
    [
      [0.6, 0.35],
      [1.2, 0.9],
      [0.3, 1.2],
    ],
    'limestoneTrim',
    6,
  );
  dentils(h, 52.7, 47.7, H - 0.1, 0.6, 0.5, 1.2, 'limestoneTrim');
  dressRoof(h, 53, 48, y, r, 'brickRed');
  return h;
}

/** Neon hung by hand round the corner. */
export const CORNER_SIGNS: SignSpec[] = [
  {
    text: 'KAIROS',
    size: 5.4,
    colour: [1, 0.075, 0.03],
    vertical: true,
    x: 51.2,
    y: 118,
    z: 103,
    turn: 0,
  },
  {
    text: 'ORBIT AIR',
    size: 3.6,
    colour: [0.12, 0.85, 0.8],
    vertical: false,
    x: -51,
    y: 100.5,
    z: 96,
    turn: Math.PI / 2,
  },
  {
    text: 'NIGHT MARKET',
    size: 2.4,
    colour: [1, 0.62, 0.12],
    vertical: false,
    x: 86,
    y: 19.5,
    z: 111.5,
    turn: 0,
    flicker: 1,
  },
  {
    text: 'MOONMILK',
    size: 2.7,
    colour: [0.35, 0.95, 0.42],
    vertical: true,
    x: 50.6,
    y: 58,
    z: 160,
    turn: 0,
  },
  {
    text: 'RIOT RADIO',
    size: 1.9,
    colour: [1, 0.12, 0.42],
    vertical: true,
    x: 51.6,
    y: 26,
    z: 60,
    turn: 0,
  },
  {
    text: 'CAFE',
    size: 1.5,
    colour: [0.15, 0.9, 0.85],
    vertical: false,
    x: 53,
    y: 8.6,
    z: 88,
    turn: -Math.PI / 2,
  },
  {
    text: 'TAILOR',
    size: 1.3,
    colour: [0.35, 0.95, 0.42],
    vertical: false,
    x: 53,
    y: 8.6,
    z: 70,
    turn: -Math.PI / 2,
  },
  {
    text: 'BATHS',
    size: 2.2,
    colour: [0.2, 0.55, 1],
    vertical: true,
    x: -48.6,
    y: 34,
    z: 74,
    turn: 0,
  },
  {
    text: 'DANCE',
    size: 2,
    colour: [1, 0.12, 0.42],
    vertical: true,
    x: -48.8,
    y: 24,
    z: 122,
    turn: 0,
  },
];

/** The lanes of flying cars down the canyon, one that turns in from the side street, and the cars parked at both kerbs. */
export function cityLanes(): Lane[] {
  const lane = (
    x: number,
    yy: number,
    sway: number,
    back: boolean,
    count: number,
    speed: number,
  ): Lane => {
    const p = Array.from({ length: 9 }, (_, i) =>
      V(x + Math.sin(i * 1.3 + x) * sway, yy + Math.cos(i * 0.9 + x) * sway * 0.5, 1380 - i * 325),
    );
    return { curve: new CatmullRomCurve3(back ? p.reverse() : p), count, speed, spread: 1.6 };
  };
  const cross = new CatmullRomCurve3([
    V(900, 190, 131),
    V(700, 158, 131),
    V(575, 128, 131),
    V(470, 84, 131),
    V(380, 67, 131),
    V(200, 66, 131),
    V(80, 70, 130),
    V(10, 80, 100),
    V(-16, 92, 0),
    V(-20, 96, -200),
    V(-14, 100, -900),
  ]);
  return [
    lane(26, 108, 4, false, 62, 21),
    lane(-28, 120, 4, true, 62, 22),
    lane(31, 60, 3, false, 74, 17),
    lane(-31, 48, 3, true, 74, 16),
    lane(30, 190, 4, false, 44, 27),
    lane(-32, 236, 5, true, 44, 28),
    lane(20, 1.0, 0, false, 84, 12),
    lane(-20, 1.0, 0, true, 84, 12),
    { curve: cross, count: 34, speed: 19, spread: 1.2 },
    ...[-1, 1].map((s) => ({
      curve: new CatmullRomCurve3([
        V(s * 36.6, 0.75, s * 230),
        V(s * 36.6, 0.75, 0),
        V(s * 36.6, 0.75, s * -230),
      ]),
      count: 33,
      speed: 0,
      spread: 0.12,
    })),
  ];
}

/** Where steam rises: by hand round the corner, and from a good share of the lower roofs. */
export function plumes(pick: Rng, lows: readonly Spot[]): Vent[] {
  const vents: Vent[] = [
    { p: [-60, 95, 101], r: 1.3, rise: 26 },
    { p: [-88, 95.5, 82], r: 0.9, rise: 18 },
    { p: [22, 0.1, 104], r: 1.1, rise: 15 },
    { p: [-24, 0.1, 58], r: 1.2, rise: 18 },
    { p: [31, 0.1, 158], r: 1.0, rise: 13 },
    { p: [12, 0.1, -30], r: 1.3, rise: 20 },
    ...DECK_VENTS,
    ...CATHEDRAL_VENTS,
  ];
  // the city's boilers: a good share of the lower roofs near the camera let off steam
  for (const s of lows) {
    if (Math.abs(s.x) < 520 && s.z > -900 && s.z < 900 && pick.chance(0.34)) {
      vents.push({
        p: [s.x + pick.range(-8, 8), LOWS[s.kind]!.h * s.sy + 3, s.z + pick.range(-8, 8)],
        r: pick.range(1.2, 3),
        rise: pick.range(22, 60),
      });
    }
  }
  return vents;
}

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
