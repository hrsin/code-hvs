import {
  DataTexture,
  type Texture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  RGBAFormat,
} from 'three/webgpu';
import { Rng } from './rng';
import { T, type N } from './tsl';
import { skyOpen, streetLight, U } from './air';
import type { GlowGrid } from './glow';
const {
  Fn,
  If,
  attribute,
  varying,
  vec2,
  vec3,
  float,
  floor,
  fract,
  fwidth,
  smoothstep,
  select,
  sin,
  step,
  texture,
  mix,
  positionWorld,
  positionGeometry,
  positionPrevious,
  normalWorldGeometry,
  normalize,
  max,
  dot,
  cameraPosition,
} = T;
/** Bare light sources. aux.y: 1 ledge lamp, 2 mast light, 3 street lamp, 4 shop window, 5 cold work light, 6 to 9 the big moving screens, 10 and 11 broad panels of cold and warm light, 12 a furnace, 13 and 14 a warm panel and a lamp under a roof, which burn by day as well. */
export function lampMaterial(pictures?: Texture): MeshBasicNodeMaterial {
  // the glow of banked fires behind tall panes: it breathes, and is brightest low down
  const furnace = mix(
    vec3(1.5, 0.42, 0.06),
    vec3(2.6, 1.15, 0.3),
    sin(positionWorld.y.mul(0.21).add(positionWorld.z.mul(0.13)).add(U.time.mul(0.6)))
      .mul(0.25)
      .add(sin(U.time.mul(2.3).add(positionWorld.z.mul(0.4))).mul(0.12))
      .add(0.5),
  ).mul(smoothstep(66, 22, positionWorld.y).mul(0.7).add(0.45));
  const m = new MeshBasicNodeMaterial();
  const aux = varying(attribute('aAux', 'vec4'));
  const k = floor(aux.y.add(0.5));
  const blink = step(0.55, sin(U.time.mul(2.1).add(aux.z)));
  const indoors = k.greaterThan(12.5);
  m.colorNode = select(
    k.equal(2),
    vec3(4.5, 0.22, 0.08).mul(blink.mul(0.9).add(0.1)),
    select(
      k.equal(3),
      vec3(6, 3.5, 1.5),
      select(
        k.equal(4),
        vec3(1.7, 0.95, 0.4),
        select(
          k.equal(5),
          vec3(2.4, 3.2, 3.6),
          select(
            k.equal(10),
            vec3(0.26, 0.5, 0.64),
            select(
              k.equal(11).or(k.equal(13)),
              vec3(0.62, 0.35, 0.15),
              select(k.equal(12), furnace, vec3(5, 2.7, 1.05)),
            ),
          ),
        ),
      ),
    ),
  ).mul(select(indoors, float(1), U.lamps.mul(0.97).add(0.03)));
  if (pictures) {
    const plain = m.colorNode as N;
    const cell = varying(attribute('aCell', 'vec4'));
    m.colorNode = Fn(() => {
      const c = vec3(plain).toVar();
      If(k.greaterThan(5.5).and(k.lessThan(9.5)), () => {
        c.assign(screen(pictures, k.sub(6), cell, aux.z));
      });
      return c;
    })();
  }
  return m;
}
/** One of four pictures on a wall of lamps, always moving: a tunnel rushing in, bricks of neon, a rolling grille, a torn signal. */
const screen = (pictures: Texture, which: N, cell: N, seed: N): N =>
  Fn(() => {
    const t = U.time.add(seed.mul(3.7)).toVar();
    const q = cell.xy.toVar();
    const corner = vec2(which.mod(2), floor(which.div(2)).oneMinus()).mul(0.5);
    const get = (p: N): N =>
      texture(pictures, corner.add(p.clamp(0.004, 0.996).mul(0.5))).level(float(0)).rgb;
    const a = fract(t.mul(0.21));
    const b = fract(a.add(0.5));
    const zoom = (s: N) =>
      get(q.sub(0.5).mul(s.mul(-0.62).add(1)).add(0.5)).mul(sin(s.mul(Math.PI)));
    const tunnel = zoom(a)
      .add(zoom(b))
      .mul(vec3(0.55, 1.1, 1.5));
    const tear = floor(q.y.mul(17).add(floor(t.mul(3)).mul(5.3)));
    const slip = fract(sin(tear.mul(91.7)).mul(4375.5))
      .sub(0.5)
      .mul(step(0.72, fract(sin(tear.mul(12.9)).mul(758.5))))
      .mul(0.24);
    const brick = get(q)
      .mul(
        sin(t.mul(0.9).add(q.y.mul(9)))
          .mul(0.35)
          .add(0.85),
      )
      .mul(1.5);
    const grille = get(vec2(q.x, fract(q.y.add(t.mul(0.035))))).mul(vec3(1.7, 0.62, 0.2));
    const torn = get(vec2(fract(q.x.add(slip).add(t.mul(0.02))), q.y)).mul(1.9);
    const c = select(
      which.lessThan(0.5),
      tunnel,
      select(which.lessThan(1.5), brick, select(which.lessThan(2.5), grille, torn)),
    );
    const px = fwidth(cell.y.mul(cell.w));
    const rows = mix(
      sin(cell.y.mul(cell.w).mul(Math.PI * 4))
        .mul(0.25)
        .add(0.8),
      0.8,
      smoothstep(0.04, 0.2, px),
    );
    return c
      .mul(rows)
      .mul(2.6)
      .div(U.lamps.mul(0.97).add(0.03).max(0.2))
      .mul(U.lamps.mul(0.75).add(0.25));
  })();
function leaves(n = 256): DataTexture {
  const d = new Uint8Array(n * n * 4);
  const r = new Rng(5);
  for (let i = 0; i < n * n; i++) {
    d[i * 4] = 90;
    d[i * 4 + 1] = 128;
  }
  for (let i = 0; i < 74; i++) {
    const a = r.range(0, 6.28);
    const q = Math.sqrt(r.next()) * 0.42 * n;
    const cx = n / 2 + Math.cos(a) * q;
    const cy = n / 2 + Math.sin(a) * q;
    const t = a + r.range(-0.9, 0.9);
    const L = r.range(0.055, 0.1) * n;
    const W = L * 0.42;
    const tone = r.range(60, 230);
    const c = Math.cos(t);
    const s = Math.sin(t);
    for (let y = Math.floor(cy - L); y <= cy + L; y++) {
      for (let x = Math.floor(cx - L); x <= cx + L; x++) {
        if (x < 0 || y < 0 || x >= n || y >= n) continue;
        const u = ((x - cx) * c + (y - cy) * s) / L;
        const v = (-(x - cx) * s + (y - cy) * c) / W;
        if (Math.abs(v) < 1 - u * u) {
          const o = (y * n + x) * 4;
          d[o] = tone * (0.72 + 0.28 * Math.min(1, Math.abs(v) * 3));
          d[o + 1] = 128 + v * 90;
          d[o + 3] = 255;
        }
      }
    }
  }
  const t = new DataTexture(d, n, n, RGBAFormat);
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
/** Leaf cards. Light passes through them, so they are lit from both sides and never go black. */
/** Leaves stir: a slow lean of the whole crown, and a quick tremble that differs from one spray to the next. */
export const stir = (p: N, time: N): N => {
  const lean = sin(time.mul(0.9).add(p.x.mul(0.05)).add(p.z.mul(0.07)))
    .mul(0.5)
    .add(0.5);
  const q = p.x.mul(1.7).add(p.y.mul(2.3)).add(p.z.mul(1.3));
  return vec3(
    lean.mul(0.1).add(sin(time.mul(4.1).add(q)).mul(0.035)),
    sin(time.mul(5.3).add(q.mul(1.4))).mul(0.025),
    sin(time.mul(3.6).add(q.mul(0.8))).mul(0.04),
  ).mul(lean.mul(0.6).add(0.4));
};
export function leafMaterial(glow: GlowGrid): MeshStandardNodeMaterial & { leafMap?: DataTexture } {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide }) as MeshStandardNodeMaterial & {
    leafMap?: DataTexture;
  };
  const map = leaves();
  const cell = varying(attribute('aCell', 'vec4'));
  const aux = varying(attribute('aAux', 'vec4'));
  const info = varying(attribute('aInfo', 'vec4'));
  const t = texture(map, cell.xy);
  m.leafMap = map;
  const c = Fn(() =>
    mix(
      mix(vec3(0.062, 0.145, 0.036), vec3(0.17, 0.235, 0.055), aux.z.div(255)),
      vec3(0.17, 0.12, 0.035),
      step(0.93, aux.w.div(255)),
    )
      .mul(t.r.mul(1.9).add(0.42))
      .mul(info.z),
  )().toVar();
  const n = normalize(normalWorldGeometry);
  const v = normalize(positionWorld.sub(cameraPosition));
  m.colorNode = c;
  m.opacityNode = t.a;
  m.alphaTest = 0.42;
  m.roughnessNode = float(0.92);
  m.aoNode = skyOpen(positionWorld, n);
  m.positionNode = Fn(() => {
    positionPrevious.assign(positionGeometry.add(stir(positionGeometry, U.before)));
    return positionGeometry.add(stir(positionGeometry, U.time));
  })();
  m.emissiveNode = c.mul(
    glow
      .at(positionWorld, n)
      .add(streetLight(positionWorld, n))
      .add(U.sun.mul(max(dot(v, U.sunDir), 0).pow(3).mul(0.8)))
      .add(mix(U.horizon, U.zenith, 0.4).mul(0.75)),
  );
  return m;
}
