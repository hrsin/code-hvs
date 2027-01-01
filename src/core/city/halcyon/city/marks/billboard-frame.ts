import { MeshStandardNodeMaterial } from 'three/webgpu';
import { U } from '../../engine/air';
import type { Kit, P3 } from '../kit';
import { HEADING, MARK, PANE, RAIL, THREAD } from './billboard-plan';
import { railAt } from './billboard-neon';
import { face, port, tube } from '../form-parts';
import type { Surf } from '../surfaces';
import { T } from '../../engine/tsl';

const {
  varying,
  attribute,
  positionGeometry,
  normalLocal,
  cameraPosition,
  modelWorldMatrix,
  vec4,
  Fn,
  positionPrevious,
  sin,
  mix,
  vec3,
  smoothstep,
  float,
  abs,
  normalView,
} = T;

/** A bent bar along the thread, or level where `fall` is 0: `y` is its height at place 0, `a` and `b` are places on the thread. */
function bar(
  k: Kit,
  surf: Surf,
  [a, b]: readonly [number, number],
  [r0, r1]: readonly [number, number],
  [y0, y1]: readonly [number, number],
  fall: number = THREAD.fall,
): void {
  const n = Math.max(2, Math.ceil(((b - a) * THREAD.turn) / 0.06));
  const at = (s: number, r: number, y: number): P3 => [
    Math.sin(s * THREAD.turn) * r,
    y - fall * s,
    Math.cos(s * THREAD.turn) * r,
  ];
  const f = { surf, drip: 0.4, base: 6 };
  for (let i = 0; i < n; i++) {
    const p = a + ((b - a) * i) / n;
    const q = a + ((b - a) * (i + 1)) / n;
    const out = at((p + q) / 2, 1, 0);
    const side: P3 = [out[0], 0, out[2]];
    face(k, at(p, r1, y0), at(q, r1, y0), at(q, r1, y1), at(p, r1, y1), side, f);
    face(k, at(p, r0, y0), at(q, r0, y0), at(q, r0, y1), at(p, r0, y1), [-side[0], 0, -side[2]], f);
    face(k, at(p, r0, y1), at(q, r0, y1), at(q, r1, y1), at(p, r1, y1), [0, 1, 0], f);
    face(k, at(p, r0, y0), at(q, r0, y0), at(q, r1, y0), at(p, r1, y0), [0, -1, 0], f);
  }
}
const on = (a: number, r: number, y: number): P3 => [Math.sin(a) * r, y, Math.cos(a) * r];

/** The thread's own metal, which turns with it: the rail, and a frame on two legs for each pane. */
export function threadMetal(k: Kit, roles: number, from: number, to: number): void {
  bar(k, 'blackSteel', [from, to], [PANE.r - 1.4, PANE.r - 0.25], [RAIL - 0.55, RAIL + 0.55]);
  for (const y of [-0.85, 0.5]) {
    bar(k, 'bronze', [from, to], [PANE.r - 1.5, PANE.r + 0.25], [RAIL + y, RAIL + y + 0.35]);
  }
  // shoes that run in the masts behind it, and a knob at either end
  for (let s = from + 0.1; s < to; s += 0.26) {
    const a = s * THREAD.turn;
    const u = k.at(Math.sin(a) * PANE.r, railAt(s), Math.cos(a) * PANE.r, a);
    k.box('galvanised', 0, -0.7, -1.65, 1.5, 1.4, 0.4, { drip: 0.2 }, '');
    u();
  }
  for (const s of [from, to]) {
    const a = s * THREAD.turn;
    const u = k.at(Math.sin(a) * (PANE.r - 0.6), railAt(s), Math.cos(a) * (PANE.r - 0.6), a);
    k.lathe('bronze', 0, 0, [[0.1, -2], [1.3, -1.1], [1.5, 0], [1.3, 1.1], [0.1, 2]], 14); // prettier-ignore
    u();
  }
  const half = PANE.w / 2 / PANE.r / THREAD.turn;
  for (let i = 0; i < roles; i++) {
    const level = [i - half, i + half] as const;
    const y0 = PANE.y - THREAD.fall * i - PANE.h / 2;
    const y1 = y0 + PANE.h;
    for (const [lo, hi] of [
      [y0 - 0.95, y0 - 0.15],
      [y1 + 0.15, y1 + 0.95],
    ] as const) {
      bar(k, 'blackSteel', level, [PANE.r - 0.9, PANE.r + 0.1], [lo, hi], 0);
      bar(
        k,
        'gold',
        level,
        [PANE.r - 0.2, PANE.r + 0.3],
        lo < y0 ? [hi, hi + 0.13] : [lo - 0.13, lo],
        0,
      );
    }
    for (const e of [-1, 1]) {
      const edge = (i + e * half) * THREAD.turn;
      tube(
        k,
        on(edge, PANE.r - 0.5, y0 - 0.9),
        on(edge, PANE.r - 0.5, y1 + 0.9),
        0.34,
        'blackSteel',
        7,
      );
      const leg = i + e * half * 0.62;
      const a = leg * THREAD.turn;
      for (const o of [-0.012, 0.012]) {
        tube(
          k,
          on(a + o, PANE.r - 0.7, railAt(leg)),
          on(a + o, PANE.r - 0.5, y0 - 0.6),
          0.24,
          'bronze',
          7,
        );
      }
    }
  }
}

/**
 * What stands still, built with the tower: masts the thread climbs on, the beam the heading hangs from, and the ring
 * that marks the middle. All of it is behind what turns: something thin and still in front of a moving light leaves
 * the picture's smoothing over time nothing to go by, and the light comes apart round it.
 */
export function standMetal(k: Kit): void {
  const r = HEADING.r - 0.7;
  const top = 326;
  const foot = 193;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.lathe(
      'blackSteel',
      Math.sin(a) * r,
      Math.cos(a) * r,
      [
        [0.9, foot],
        [0.9, foot + 3],
        [0.4, foot + 3.6],
        [0.4, top],
        [0.1, top + 2.4],
      ],
      8,
      { drip: 2 },
    );
    for (const y of [214, 251, 288, 318]) {
      tube(k, on(a, r, y), on(a, 37, y + 2.5), 0.24, 'blackSteel', 5);
    }
  }
  const round = (Math.PI * 2) / THREAD.turn;
  for (const y of [foot + 4, top - 4]) {
    bar(k, 'bronze', [0, round], [r - 0.35, r + 0.35], [y, y + 0.8], 0);
  }
  const wide = Math.PI / 4 / THREAD.turn;
  const beam = HEADING.y + HEADING.size + 1.6;
  bar(k, 'bronze', [-wide, wide], [r - 0.3, r + 0.4], [beam, beam + 0.8], 0);
  for (const a of [0.1, 0.27, 0.42, 0.6].flatMap((v) => [v, -v])) {
    const to = HEADING.y + (Math.abs(a) < 0.4 ? HEADING.size - 0.6 : 1.8);
    tube(k, on(a, r, beam), on(a, r, to), 0.1, 'blackSteel', 5);
  }
  port(k, 0, RAIL, r + 0.75, 0.5, MARK + 0.2, MARK + 0.85, 40, 'bronze');
  for (const e of [-1, 1]) {
    k.box('gold', 0, RAIL + e * (MARK + 1.3) - 0.8, r + 0.5, 0.4, 1.6, 0.5, {}, '');
  }
}

/** Lit tube that keeps its colour, and swells with distance: thinner than a pixel it would break up into dashes. */
export function neonLines(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const v = varying(attribute('aHue', 'vec3'));
  const fat = positionGeometry.add(
    normalLocal.mul(
      cameraPosition
        .distance(modelWorldMatrix.mul(vec4(positionGeometry, 1)).xyz)
        .mul(0.00062)
        .sub(0.11)
        .clamp(0, 0.24),
    ),
  );
  m.positionNode = Fn(() => {
    const p = fat.toVar();
    positionPrevious.assign(p);
    return p;
  })();
  const hum = sin(U.time.mul(47)).mul(0.02).add(0.97);
  m.colorNode = mix(mix(vec3(0.8, 0.77, 0.7), v, 0.5), v.mul(0.3), smoothstep(0.1, 0.6, U.lamps));
  m.roughnessNode = float(0.14);
  m.emissiveNode = v
    .mul(abs(normalView.z).mul(0.9).add(0.6))
    .mul(1.55)
    .mul(U.lamps.mul(0.72).add(0.28))
    .mul(hum);
  return m;
}
