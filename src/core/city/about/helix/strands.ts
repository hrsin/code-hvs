// Lays out the double helix: every grain's place, the way it faces, and the skill it belongs to.
//
// Units: the helix turns round the y axis, y = 0 is its middle, and about 2.9 of its height is on screen.

import type { SkillGroup } from './content';

type Vec = [number, number, number];

const TAU = Math.PI * 2;
export const RADIUS = 0.85;
const PITCH = 1.55; // height of one turn
export const END = 1.95; // the strands run from -END to END
const THREADS = 6; // fine threads wound into each strand

export interface Helix {
  count: number;
  /** x, y, z, size */
  home: Float32Array;
  /** The way the grain faces, then how light it is. */
  face: Float32Array;
  /** Kind (-1 strand or rung, -2 drifting dust, otherwise the category), skill (-1 none), height from the bottom,
   * seed (plus 1 for a bead). */
  info: Float32Array;
  /** Beads come last, GRAINS_PER_BEAD for each skill. */
  beadsFrom: number;
  /** Each bead grain's place in its bead, and its size. */
  beadShape: Float32Array;
  grainsPerBead: number;
}

const around = (distance: number, angle: number, y: number): Vec => [
  Math.cos(angle) * distance,
  y,
  Math.sin(angle) * distance,
];

/** A place on one of the two strands. */
export const onStrand = (strand: number, y: number): Vec =>
  around(RADIUS, -(y / PITCH) * TAU + strand * Math.PI, y);

/** Seeded, so the helix is the same every time. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `detail` from 0 to 1 sets the number of grains. */
export function layStrands(groups: SkillGroup[], detail: number): Helix {
  const rand = random(11);
  /** Bell curve around 0. */
  const bell = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(TAU * rand());
  const home: number[] = [];
  const face: number[] = [];
  const info: number[] = [];
  const grain = 0.0068 / Math.sqrt(detail);

  const add = (
    p: Vec,
    n: Vec,
    size: number,
    tone: number,
    kind: number,
    skill: number,
    bead = 0,
  ) => {
    const d = Math.hypot(...n) || 1;
    home.push(p[0], p[1], p[2], size);
    face.push(n[0] / d, n[1] / d, n[2] / d, tone);
    info.push(kind, skill, p[1] + END, rand() * 0.99 + bead);
  };

  for (const strand of [0, 1]) {
    const n = 34000 * detail;
    for (let i = 0; i < n; i++) {
      const y = -END + rand() * END * 2;
      const angle = -(y / PITCH) * TAU + strand * Math.PI;
      // most grains follow one of the fine threads, the rest are a loose haze round them
      const haze = rand() < 0.2;
      const thread = Math.floor(rand() * THREADS);
      const turn = (thread / THREADS) * TAU + angle * 3.5;
      const spread = haze ? 0.05 : 0.0055;
      const open = 0.058 + 0.014 * Math.sin(angle * 2.3 + thread);
      const out = (haze ? 0 : Math.cos(turn) * open) + bell() * spread;
      const up = (haze ? 0 : Math.sin(turn) * open) + bell() * spread;
      const p = around(RADIUS + out, angle + bell() * 0.004, y + up);
      const facing: Vec = [Math.cos(angle) * out, up, Math.sin(angle) * out];
      add(
        p,
        facing,
        grain * (haze ? 0.75 : 1) * (0.7 + rand() * 0.7),
        haze ? rand() * 0.5 : 0.25 + rand() * 0.75,
        -1,
        -1,
      );
    }
  }

  // rungs: dotted lines that leave the middle open
  for (let y = -END + 0.05; y < END; y += PITCH / 11) {
    const a = onStrand(0, y);
    const b = onStrand(1, y);
    for (let i = 0; i < 620 * detail; i++) {
      const side = rand() < 0.5;
      const t = 0.03 + rand() * 0.44;
      const s = side ? t : 1 - t;
      const p: Vec = [a[0] + (b[0] - a[0]) * s, y, a[2] + (b[2] - a[2]) * s].map(
        (v) => v + bell() * 0.0045,
      ) as Vec;
      add(p, [bell(), 1, bell()], grain * (0.7 + rand() * 0.5), 0.2 + rand() * 0.6, -1, -1);
    }
  }

  for (let i = 0; i < 1800 * detail; i++) {
    const p = around(0.3 + rand() * 0.9, rand() * TAU, -2 + rand() * 4);
    add(p, p, grain * (0.6 + rand() * 0.8), rand(), -2, -1);
  }

  const beadsFrom = home.length / 4;
  const grainsPerBead = Math.round(420 * detail);
  const beadShape: number[] = [];
  let skill = 0;
  groups.forEach((group, g) => {
    for (const _ of group.skills) {
      for (let i = 0; i < grainsPerBead; i++) {
        const d: Vec = [bell(), bell(), bell()];
        const size = Math.hypot(...d) || 1;
        // a small ball with a few grains floating off it
        const r = (i % 5 === 0 ? 0.045 + rand() ** 2 * 0.06 : 0.034) / size;
        beadShape.push(d[0] * r, d[1] * r, d[2] * r, grain * (0.8 + rand() * 0.5));
        add([0, 0, 0], d, 0, 0.5 + rand() * 0.5, g, skill, 1);
      }
      skill++;
    }
  });

  return {
    count: home.length / 4,
    home: new Float32Array(home),
    face: new Float32Array(face),
    info: new Float32Array(info),
    beadsFrom,
    beadShape: new Float32Array(beadShape),
    grainsPerBead,
  };
}
