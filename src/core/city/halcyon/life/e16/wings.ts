import type { Geo, PO } from './geo';
import { ALU, BLK, bolt, CF, ORG, plate, RED, STL, wing, type P2 } from './pieces';

const WHITE: PO = { color: 0xf4f0ea, rough: 0.4 };
const TAPE: PO = { color: 0x08090a, rough: 0.8 };
/** One element: chord, height and place of its nose, and how far it is tilted, in degrees. */
type Element = readonly [chord: number, y: number, z: number, deg: number, camber: number];
const rad = (d: number): number => (d * Math.PI) / 180;

/** A bead round the edge of a plate, as the two skins are closed with a strip of cloth. */
function bead(g: Geo, p: readonly P2[], x: number, r: number, o: PO): void {
  p.forEach(([z, y], i) => {
    const [z2, y2] = p[(i + 1) % p.length]!;
    g.bar([x, y, z], [x, y2, z2], r, o, 6);
    g.sphere(r, x, y, z, o, 6, 5);
  });
}
/** A small lip standing up along the back of an element, folded from thin metal. */
function lip(g: Geo, [c, y, z, deg]: Element, x0: number, x1: number, h: number): void {
  g.push((x0 + x1) / 2, y + c * Math.sin(rad(deg)), z + c * Math.cos(rad(deg)), 0, -rad(deg));
  g.box(x1 - x0, h, 0.0022, 0, h / 2 - 0.001, 0, ALU);
  g.box(x1 - x0, 0.0016, 0.012, 0, 0.0016, -0.006, ALU);
  g.pop();
}
/** The pad that holds the end of an element against the outside of its plate, with a screw at both ends. */
function pad(g: Geo, [c, y, z, deg]: Element, x: number, side: number): void {
  const a = rad(deg);
  const l = c * 0.52;
  const m = c * 0.42;
  g.push(x, y + m * Math.sin(a) - c * 0.05, z + m * Math.cos(a), 0, -a);
  g.box(0.004, 0.017, l, 0, 0, 0, CF);
  for (const e of [-1, 0, 1]) bolt(g, side * 0.0035, 0, e * l * 0.4, { rz: Math.PI / 2 }, 0.0046);
  g.pop();
}
/** Thin webs that keep the slot between two elements open. */
function webs(g: Geo, lower: Element, upper: Element, at: readonly number[]): void {
  const [c, y, z, deg] = lower;
  const a = rad(deg);
  const ty = y + c * Math.sin(a);
  const tz = z + c * Math.cos(a);
  const [, uy, uz] = upper;
  for (const x of at) {
    plate(
      g,
      [
        [tz - 0.055, ty - 0.03],
        [uz + 0.045, uy - 0.028],
        [uz + 0.06, uy + 0.022],
        [tz - 0.03, ty + 0.012],
      ],
      x,
      0.003,
      STL,
    );
  }
}
const slot = (z: number, y: number, l: number, h: number, up: number): P2[] => [
  [z, y],
  [z + l, y + up],
  [z + l, y + up + h],
  [z, y + h],
];

/** The plate at the end of the rear wing: cut away under the flaps, slotted near its top, with a bead round the edge and a coloured foot. */
const END: readonly P2[] = [
  [0.88, 0.6],
  [1.265, 0.6],
  [1.305, 0.632],
  [1.33, 0.69],
  [1.365, 0.752],
  [1.415, 0.795],
  [1.45, 0.85],
  [1.452, 1.075],
  [1.43, 1.108],
  [1.385, 1.125],
  [0.97, 1.125],
  [0.915, 1.1],
  [0.88, 1.045],
];
const FOOT: readonly P2[] = [
  [0.883, 0.603],
  [1.264, 0.603],
  [1.303, 0.634],
  [1.328, 0.69],
  [1.336, 0.704],
  [0.883, 0.704],
];
const REAR: readonly Element[] = [
  [0.3, 0.72, 0.96, 6, 0.1],
  [0.17, 0.79, 1.225, 26, 0.11],
  [0.14, 0.885, 1.335, 44, 0.11],
  [0.24, 1.03, 1.0, 8, 0.09],
];

function rear(g: Geo): void {
  const w = 0.45;
  for (const [c, y, z, deg, m] of REAR) wing(g, c, -w, w, y, z, deg, CF, m);
  lip(g, REAR[2]!, -w + 0.004, w - 0.004, 0.015);
  lip(g, REAR[3]!, -w + 0.004, w - 0.004, 0.011);
  webs(g, REAR[0]!, REAR[1]!, [-0.15, 0.15]);
  webs(g, REAR[1]!, REAR[2]!, [-0.15, 0.15]);
  const slots = Array.from({ length: 4 }, (_, i) =>
    slot(1.285, 1.004 + i * 0.024, 0.125, 0.012, 0.008),
  );
  for (const x of [-1, 1]) {
    plate(g, [...END], x * 0.456, 0.008, CF, slots);
    bead(g, END, x * 0.456, 0.0052, TAPE);
    plate(g, [...FOOT], x * 0.4612, 0.003, RED);
    g.box(0.0032, 0.006, 0.452, x * 0.4612, 0.712, 1.109, WHITE);
    // a fin over each slot turns the air outwards
    for (let i = 0; i < 4; i++) {
      g.push(x * 0.4635, 1.017 + i * 0.024, 1.3475, 0, -0.064, x * -0.62);
      g.box(0.013, 0.0016, 0.122, 0, 0, 0, CF);
      g.pop();
    }
    for (const e of REAR) pad(g, e, x * 0.462, x);
    for (const [z, y] of [
      [0.905, 0.632],
      [1.08, 0.632],
      [1.235, 0.632],
      [0.91, 1.05],
      [1.425, 0.9],
    ] as const) {
      bolt(g, x * 0.4625, y, z, { rz: Math.PI / 2 });
    }
    // a strake inside the foot, and the struts with their brackets
    g.push(x * 0.443, 0.655, 1.08, 0, 0, x * 0.35);
    g.box(0.034, 0.003, 0.3, 0, 0, 0, CF);
    g.pop();
    g.bar([x * 0.12, 0.44, 0.9], [x * 0.14, 0.7, 1.07], 0.011, CF, 8);
    g.bar([x * 0.13, 0.62, 0.72], [x * 0.18, 0.7, 1.02], 0.008, CF, 8);
    for (const [u, z] of [
      [0.14, 1.07],
      [0.18, 1.02],
    ] as const) {
      g.box(0.026, 0.02, 0.034, x * u, 0.698, z, ALU);
      bolt(g, x * (u + 0.014), 0.698, z, { rz: Math.PI / 2 }, 0.0045);
    }
  }
}

/** The plate at the end of the front wing, with a slot behind the flaps. */
const TIP: readonly P2[] = [
  [-1.6, 0.04],
  [-1.13, 0.04],
  [-1.095, 0.075],
  [-1.08, 0.12],
  [-1.09, 0.215],
  [-1.105, 0.25],
  [-1.14, 0.264],
  [-1.26, 0.265],
  [-1.4, 0.228],
  [-1.52, 0.17],
  [-1.585, 0.125],
  [-1.6, 0.095],
];
const MAIN: Element = [0.24, 0.075, -1.56, 3, 0.07];
const FLAPS: readonly Element[] = [
  [0.15, 0.105, -1.345, 20, 0.1],
  [0.12, 0.16, -1.225, 38, 0.1],
];

function front(g: Geo): void {
  wing(g, MAIN[0], -0.66, 0.66, MAIN[1], MAIN[2], MAIN[3], CF, MAIN[4]);
  for (const x of [-1, 1]) {
    const l = Math.min(x * 0.17, x * 0.65);
    const r = Math.max(x * 0.17, x * 0.65);
    for (const [c, y, z, deg, m] of FLAPS) wing(g, c, l, r, y, z, deg, CF, m);
    lip(g, FLAPS[1]!, l + 0.003, r - 0.003, 0.011);
    webs(g, MAIN, FLAPS[0]!, [x * 0.3, x * 0.48]);
    webs(g, FLAPS[0]!, FLAPS[1]!, [x * 0.3, x * 0.48]);
    plate(g, [...TIP], x * 0.665, 0.008, ORG, [
      slot(-1.19, 0.075, 0.07, 0.013, 0.012),
      slot(-1.19, 0.1, 0.07, 0.013, 0.012),
    ]);
    bead(g, TIP, x * 0.665, 0.0048, TAPE);
    // a flat foot along the ground, rolled down at its outer edge, and a small wing outside that lifts the air over the tyre
    g.box(0.052, 0.004, 0.46, x * 0.692, 0.042, -1.36, CF);
    g.bar([x * 0.718, 0.039, -1.59], [x * 0.718, 0.039, -1.13], 0.0055, CF, 8);
    const u = [x * 0.67, x * 0.735].sort((p, q) => p - q) as [number, number];
    wing(g, 0.17, u[0], u[1], 0.138, -1.4, 17, CF, 0.1);
    plate(
      g,
      [
        [-1.405, 0.122],
        [-1.3, 0.128],
        [-1.225, 0.176],
        [-1.24, 0.2],
        [-1.33, 0.172],
        [-1.405, 0.15],
      ],
      x * 0.737,
      0.003,
      CF,
    );
    plate(
      g,
      [
        [-1.42, 0.02],
        [-1.12, 0.02],
        [-1.12, 0.05],
        [-1.42, 0.05],
      ],
      x * 0.61,
      0.006,
      CF,
    );
    for (const e of [0.28, 0.45]) {
      plate(
        g,
        [
          [-1.5, 0.03],
          [-1.34, 0.022],
          [-1.34, 0.066],
          [-1.5, 0.07],
        ],
        x * e,
        0.003,
        CF,
      );
    }
    // hangers under the nose, with the plate they are screwed to
    plate(
      g,
      [
        [-1.5, 0.075],
        [-1.36, 0.075],
        [-1.24, 0.19],
        [-1.3, 0.2],
      ],
      x * 0.05,
      0.006,
      CF,
    );
    g.box(0.022, 0.005, 0.12, x * 0.056, 0.083, -1.43, ALU);
    for (const z of [-1.475, -1.385]) bolt(g, x * 0.06, 0.087, z, {}, 0.0045);
    // screws, and the row of holes in which the last flap is set
    for (const [z, y] of [
      [-1.565, 0.085],
      [-1.47, 0.135],
      [-1.115, 0.09],
      [-1.14, 0.24],
    ] as const) {
      bolt(g, x * 0.671, y, z, { rz: Math.PI / 2 });
    }
    for (let i = 0; i < 5; i++) {
      const a = 0.5 + i * 0.16;
      g.cyl(
        0.0034,
        0.0034,
        0.004,
        8,
        x * 0.67,
        0.165 + Math.sin(a) * 0.08,
        -1.225 + Math.cos(a) * 0.08,
        { ...BLK, rz: Math.PI / 2 },
      );
    }
    bolt(g, x * 0.671, 0.165, -1.225, { rz: Math.PI / 2 }, 0.0075);
    g.box(0.003, 0.014, 0.44, x * 0.6702, 0.06, -1.36, WHITE);
  }
}

/** Both wings, as built up from carbon plates, folded strips and screws. */
export function wings(g: Geo): void {
  g.push(0, 0, 0.05);
  front(g);
  g.pop();
  g.push(0, 0, -0.05);
  rear(g);
  g.pop();
}
