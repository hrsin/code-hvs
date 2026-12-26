import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshStandardNodeMaterial,
  SphereGeometry,
  type Material,
} from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Emitter } from '../engine/glow';
import { T } from '../engine/tsl';
import { U } from '../engine/air';
import { finish } from '../engine/pace';
import { Kit, type P3 } from '../city/kit';
import { geometries } from '../city/kit-geometry';
import { glyph } from './letters';
import { rod, tube } from './loft';
const { attribute, varying, vec3, float, floor, mix, sin, step, fract, dot, normalView, abs } = T;
export interface SignSpec {
  text: string;
  size: number;
  colour: P3;
  vertical: boolean;
  x: number;
  y: number;
  z: number;
  turn: number;
  flicker?: number;
}
/** Adds one sign. Neon with a body: bronze tray, enamel face, bent glass tubes on little stand-offs. Colour stays in the core instead of burning to white. */
function sign(
  k: Kit,
  s: SignSpec,
  out: BufferGeometry[],
  made: Neon[],
  coarse: boolean,
): Emitter[] {
  const id = numbers++;
  const back = k.at(s.x, s.y, s.z, s.turn);
  const tubes: BufferGeometry[] = [];
  const bad = s.flicker ? Math.floor(s.flicker * 7.3 + s.text.length * 0.6) % s.text.length : -1;
  const chars = [...s.text];
  const gap = 0.24;
  const H = s.size;
  const D = 0.62;
  const L = chars.map((c) => glyph(c));
  const long = L.reduce((a, g) => a + g.w + gap, -gap);
  const step1 = 1.27;
  const W = s.vertical ? H * 1.5 : (long + 0.9) * H;
  const tall = s.vertical ? H * (chars.length * step1 + 0.55) : H * 1.62;
  k.box('tealEnamel', 0, -tall / 2, 0, W, tall, D * 0.7, { drip: 0.4 }, '');
  for (const e of [-1, 1]) {
    k.box('bronze', (e * W) / 2, -tall / 2 - 0.3, 0, 0.36, tall + 0.6, D, {}, '');
    k.box('bronze', 0, (e * tall) / 2 - (e > 0 ? 0 : 0.36), 0, W + 0.9, 0.36, D * 1.2, {}, '');
  }
  if (s.vertical) {
    for (let i = 0; i < 3; i++) {
      k.box(
        'bronze',
        0,
        tall / 2 + 0.36 + i * 0.5,
        0,
        W * (0.8 - i * 0.24),
        0.5,
        D * (1 - i * 0.15),
        {},
        '',
      );
      k.box(
        'bronze',
        0,
        -tall / 2 - 0.86 - i * 0.5,
        0,
        W * (0.8 - i * 0.24),
        0.5,
        D * (1 - i * 0.15),
        {},
        '',
      );
    }
  }
  for (let y = -tall / 2 + 1.5; s.vertical && y < tall / 2; y += 6) {
    for (const e of [-1, 1]) {
      k.box('darkSteel', e * W * 0.3, y, -D * 0.35 - 1.1, 0.16, 0.16, 2.2, {}, '');
    }
  }
  let u = -long / 2;
  const r = H * 0.028;
  const front = D * 0.35 + 0.16;
  for (const side of [1, -1]) {
    u = -long / 2;
    L.forEach((g, i) => {
      const first = tubes.length;
      const ox = s.vertical ? (-g.w * H) / 2 : u * H;
      const oy = s.vertical ? tall / 2 - H * (0.4 + (i + 0.94) * step1 - 0.18) : -H / 2;
      for (const st of g.strokes) {
        for (const off of [-1, 1]) {
          const o = off * H * 0.032;
          const p = st.map(
            ([x, y]) => [(ox + x * H * 0.96 + o) * side, oy + y * H + o * 0.35, front * side] as P3,
          );
          const sharp = st.length < 7;
          tubes.push(
            sharp
              ? polyline(p, r)
              : tube(p, r, st.length * (coarse ? 1 : 3), false, coarse ? 4 : 7),
          );
          if (off > 0) {
            for (const j of [0, st.length - 1]) {
              k.box(
                'galvanised',
                p[j]![0],
                p[j]![1],
                (front * side) / 1.3,
                0.07,
                0.07,
                0.3,
                {},
                '',
              );
            }
          }
        }
      }
      for (const t of tubes.slice(first)) paint(t, s.colour, i === bad ? 1 + s.x : 0, id);
      u += g.w + gap;
    });
  }
  back();
  const turn = new Matrix4().makeRotationY(s.turn).setPosition(s.x, s.y, s.z);
  for (const t of tubes) {
    t.applyMatrix4(turn);
    out.push(t);
  }
  const N: P3 = [Math.sin(s.turn), 0, Math.cos(s.turn)];
  const emitters: Emitter[] = [];
  const n = s.vertical ? chars.length : Math.max(1, Math.round(chars.length / 2));
  for (const side of [1, -1]) {
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5;
      emitters.push({
        p: [
          s.x + N[0] * side * 1.2 + (s.vertical ? 0 : N[2] * W * t),
          s.y + (s.vertical ? tall * t : 0),
          s.z + N[2] * side * 1.2 - (s.vertical ? 0 : N[0] * W * t),
        ],
        c: [...s.colour],
        power: H * H * 1.1,
        r: H * 0.8,
        n: [N[0] * side, 0, N[2] * side],
      });
    }
  }
  made.push({ id, text: s.text, x: s.x, y: s.y, z: s.z, turn: s.turn, w: W, h: tall });
  return emitters;
}
function paint(g: BufferGeometry, c: P3, buzz: number, id: number): void {
  const n = g.attributes.position!.count;
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([...c, buzz], i * 4);
  g.setAttribute('aGlow', new BufferAttribute(a, 4));
  g.setAttribute('aSign', new BufferAttribute(new Float32Array(n).fill(id), 1));
}
/** A finished sign as something that can be struck: its number in the shader, its middle and its size. */
export interface Neon {
  id: number;
  text: string;
  x: number;
  y: number;
  z: number;
  turn: number;
  w: number;
  h: number;
}
let numbers = 0;
/** Any number of signs as two draws: one for the metalwork, one for the glass. On a sign that flickers, one letter is failing and the rest hold steady. */
export interface Signs {
  group: Group;
  emitters: Emitter[];
  signs: Neon[];
  dispose(): void;
}
export function* buildSigns(
  list: readonly SignSpec[],
  metals: Material,
  coarse = false,
): Generator<void, Signs> {
  const k = new Kit();
  const tubes: BufferGeometry[] = [];
  const signs: Neon[] = [];
  const emitters: Emitter[] = [];
  for (const s of list) {
    emitters.push(...sign(k, s, tubes, signs, coarse));
    yield;
  }
  const glass = mergeGeometries(tubes)!;
  const m = new MeshStandardNodeMaterial();
  const glow = varying(attribute('aGlow', 'vec4'));
  const c = glow.rgb;
  tubes.forEach((t) => t.dispose());
  yield;
  // a struck sign flares, stutters, goes dark, tries again twice and holds
  const age = U.time.sub(U.struck.y);
  const hit = step(abs(varying(attribute('aSign', 'float')).sub(U.struck.x)), 0.5)
    .mul(step(0, age))
    .mul(step(age, 3));
  const noise = fract(sin(floor(age.mul(26)).mul(12.9898)).mul(43758.5));
  const shock = mix(
    5,
    mix(step(0.55, noise).mul(1.8), mix(0, step(0.3, noise), step(1.7, age)), step(1.1, age)),
    step(0.12, age),
  );
  const beat = floor(U.time.mul(9));
  const steady = mix(
    1,
    step(0.35, fract(sin(beat.add(glow.w).mul(12.9898)).mul(43758.5)))
      .mul(step(0.2, fract(U.time.mul(0.13).add(glow.w.mul(0.37)))))
      .mul(0.85)
      .add(0.15),
    step(0.5, abs(glow.w)),
  );
  const f = mix(steady, shock, hit);
  m.colorNode = c
    .mul(0.25)
    .add(0.05)
    .mul(mix(1, shock.min(1).mul(0.85).add(0.15), hit));
  m.roughnessNode = float(0.12);
  m.emissiveNode = c
    .mul(
      abs(dot(normalView, vec3(0, 0, 1)))
        .mul(1.1)
        .add(0.55),
    )
    .mul(1.75)
    .mul(U.lamps)
    .mul(f);
  const group = new Group();
  const own: BufferGeometry[] = [glass];
  group.add(new Mesh(glass, m));
  for (const [, g] of geometries(k)) {
    const b = new Mesh(g, metals);
    b.castShadow = b.receiveShadow = true;
    group.add(b);
    own.push(g);
  }
  return {
    group,
    emitters,
    signs,
    dispose: () => {
      own.forEach((g) => g.dispose());
      m.dispose();
      group.removeFromParent();
    },
  };
}
export const buildSign = (s: SignSpec, metals: Material): Signs => finish(buildSigns([s], metals));
/** One line of bent glass tube with its stand-offs, starting at `x`, baseline `y`, in the plane z = 0. `twin` doubles each stroke. Returns the width. */
export function neonLine(
  k: Kit,
  out: BufferGeometry[],
  text: string,
  x: number,
  y: number,
  size: number,
  twin = false,
  thick = 0.034,
): number {
  const r = size * thick;
  const gap = 0.22;
  let u = 0;
  for (const c of text) {
    const g = glyph(c);
    for (const st of g.strokes) {
      for (const off of twin ? [-1, 1] : [0]) {
        const o = off * size * 0.036;
        const p = st.map(
          ([a, b]) => [x + u * size + a * size * 0.96 + o, y + b * size + o * 0.35, 0] as P3,
        );
        out.push(st.length < 7 ? polyline(p, r) : tube(p, r, st.length * 2, false, 6));
        if (off >= 0) {
          for (const j of [0, st.length - 1]) {
            k.box('galvanised', p[j]![0], p[j]![1] - r, -0.22, r * 1.4, r * 2, 0.4, {}, '');
          }
        }
      }
    }
    u += g.w + gap;
  }
  return (u - gap) * size;
}
export const lineWidth = (text: string, size: number): number => {
  let u = 0;
  for (const c of text) u += glyph(c).w + 0.22;
  return (u - 0.22) * size;
};
/** Straight tube runs with ball joints, so corners stay crisp. */
function polyline(p: P3[], r: number): BufferGeometry {
  const g: BufferGeometry[] = [];
  for (let i = 0; i < p.length - 1; i++) g.push(rod(p[i]!, p[i + 1]!, r));
  for (const q of p) {
    const b = new SphereGeometry(r, 7, 5);
    b.deleteAttribute('uv');
    b.translate(...q);
    g.push(b);
  }
  return mergeGeometries(g)!;
}
