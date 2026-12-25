import {
  MeshStandardNodeMaterial,
  Vector4,
  type DataArrayTexture,
  type Texture,
} from 'three/webgpu';
import { T, type N } from './tsl';
import { roadPools, skyOpen, streetLight, U, wetAt } from './air';
import type { GlowGrid } from './glow';
import { SURF_NAMES, SURFACES } from '../city/surfaces';
const {
  Fn,
  attribute,
  varying,
  vec2,
  vec3,
  float,
  int,
  uv,
  texture,
  uniformArray,
  floor,
  fract,
  sin,
  dot,
  mix,
  max,
  min,
  abs,
  exp,
  smoothstep,
  fwidth,
  select,
  cross,
  normalize,
  positionWorld,
  normalWorldGeometry,
  cameraViewMatrix,
  cameraPosition,
  clamp,
  property,
} = T;
export const hash1 = (p: N): N => fract(sin(p.mul(127.1)).mul(43758.5453));
export const hash2 = (p: N): N => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));
/** Shader variables that carry one evaluation into the other slots of a material. */
export const slots = () =>
  ({
    nn: property('vec3'),
    rough: property('float'),
    metal: property('float'),
    extra: property('vec3'),
    ao: property('float'),
  }) as Record<string, N>;
export interface Shared {
  scans: Texture;
  reliefs: DataArrayTexture;
  glow: GlowGrid;
}
/** Direction to the right along a wall, matching how the kit lays out its metre coordinates. */
export const tangentOf = (n: N): N =>
  select(abs(n.y).greaterThan(0.92), vec3(1, 0, 0), normalize(cross(vec3(0, 1, 0), n)));
const table = (k: number) =>
  uniformArray(
    SURF_NAMES.map((n) => {
      const s = SURFACES[n];
      return k === 0
        ? new Vector4(...s.a, s.layer)
        : k === 1
          ? new Vector4(...s.b, s.size)
          : k === 2
            ? new Vector4(s.rough, s.metal, s.tone, s.bump)
            : k === 3
              ? new Vector4(s.joint[0], s.joint[1], s.streak, s.wear)
              : new Vector4();
    }),
    'vec4',
  );
/** Warm lamps standing on a ledge every `L` metres throw scalloped pools up the wall behind them. */
export const uplight = (u: N, b: N, L: N): N => {
  const x = fract(u.div(max(L, 0.1)).add(0.5))
    .sub(0.5)
    .mul(L);
  const w = b.mul(0.3).add(0.4);
  return select(
    L.greaterThan(0.05),
    exp(x.div(w).mul(x.div(w)).negate())
      .mul(0.85)
      .add(0.15)
      .mul(exp(b.div(-5.5)))
      .mul(smoothstep(-0.2, 0.9, b))
      .mul(smoothstep(24, 9, b)),
    float(0),
  );
};
export const WARM = vec3(1, 0.62, 0.31);
/** The one material for stone, metal, brick, roofing and paint. The surface table says which; the mesh says where rain runs and edges rub. */
export function solidMaterial(
  { scans, reliefs, glow }: Shared,
  tint?: N,
): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const S = [0, 1, 2, 3].map(table) as N[];
  const aux = varying(attribute('aAux', 'vec4'));
  const info = varying(attribute('aInfo', 'vec4'));
  const cell = varying(attribute('aCell', 'vec4'));
  const P = slots();
  const build = Fn(() => {
    const id = int(aux.x.add(0.5)).toVar();
    const s0 = S[0]!.element(id).toVar();
    const s1 = S[1]!.element(id).toVar();
    const s2 = S[2]!.element(id).toVar();
    const s3 = S[3]!.element(id).toVar();
    const q = uv().toVar();
    const n = normalize(normalWorldGeometry).toVar();
    const px = max(fwidth(q.x), fwidth(q.y)).toVar();
    const layer = int(s0.w.add(0.5)).toVar();
    const up = smoothstep(0.7, 0.95, n.y).toVar();
    const d = texture(scans, q.div(s1.w)).depth(layer).toVar();
    const macro = texture(scans, q.div(s1.w.mul(7.3)).add(0.37))
      .depth(int(0))
      .r.toVar();
    const broad = texture(scans, vec2(q.x.add(q.y.mul(0.31)), q.y).div(71))
      .depth(int(1))
      .r.toVar();
    // block courses or metal seams, fading out before they are thinner than a pixel
    const jw = s3.x;
    const jh = s3.y;
    const row = select(jh.greaterThan(0), floor(q.y.div(max(jh, 0.01))), float(0));
    const bx = q.x.div(max(jw, 0.01)).add(fract(row.mul(0.5)));
    const col = floor(bx);
    const ex = abs(fract(bx).sub(0.5)).sub(0.5).abs().mul(jw);
    const ey = abs(fract(q.y.div(max(jh, 0.01))).sub(0.5))
      .sub(0.5)
      .abs()
      .mul(jh);
    const e = min(ex, select(jh.greaterThan(0), ey, float(9)));
    const line = select(
      jw.greaterThan(0),
      smoothstep(px.mul(0.8).add(0.009), 0.003, e).mul(smoothstep(0.2, 0.03, px)),
      float(0),
    ).toVar();
    const block = select(
      jw.greaterThan(0),
      hash2(vec2(col, row).add(id.toFloat().mul(3.7))).sub(0.5),
      float(0),
    )
      .mul(smoothstep(1.2, 0.25, px))
      .toVar();
    // carving, repeated to suit the panel's proportions
    const rid = int(aux.y.add(0.5)).toVar();
    const w = cell.z;
    const h = cell.w;
    const rep = vec2(
      max(1, floor(w.div(max(h, 0.1)).add(0.5))),
      max(1, floor(h.div(max(w, 0.1)).add(0.5))),
    );
    const R = texture(reliefs, cell.xy.mul(rep)).depth(rid).toVar();
    const carved = select(aux.y.greaterThan(0.5), float(1), float(0)).toVar();
    // weather by cause: dirt runs from the ledge above, collects in corners, splashes up from the floor
    const run = texture(scans, vec2(q.x.div(3.1), q.y.div(46))).depth(int(1)).r;
    const below = exp(info.x.div(-15));
    const streak = smoothstep(0.44, 0.72, run).mul(below).mul(s3.z).mul(up.oneMinus()).toVar();
    const soot = exp(info.x.div(-0.9))
      .mul(0.5)
      .add(exp(info.y.div(-1.1)).mul(0.42))
      .mul(up.oneMinus())
      .mul(broad.add(0.45));
    const cavity = info.z.oneMinus().add(carved.mul(R.w.oneMinus()).mul(0.7));
    const dirt = clamp(
      streak
        .mul(0.75)
        .add(soot.mul(0.7))
        .add(cavity.mul(0.55))
        .add(smoothstep(0.56, 0.76, broad).mul(0.34))
        .add(up.mul(smoothstep(0.42, 0.66, macro)).mul(0.5)),
      0,
      0.92,
    ).toVar();
    const edge = min(min(cell.x, cell.x.oneMinus()).mul(w), min(cell.y, cell.y.oneMinus()).mul(h));
    const worn = smoothstep(d.r.mul(0.16).add(0.015), 0.0, edge)
      .mul(s3.w)
      .mul(smoothstep(0.12, 0.02, px))
      .mul(smoothstep(0.38, 0.62, macro))
      .toVar();
    const metal = s2.y.toVar();
    const tone = d.r
      .sub(0.5)
      .mul(1.7)
      .add(macro.sub(0.5).mul(0.9))
      .mul(s2.z)
      .add(block.mul(0.24))
      .add(broad.sub(0.5).mul(0.45))
      .toVar();
    const brick = select(layer.equal(3), float(1), float(0));
    const mortar = smoothstep(0.66, 0.8, d.r)
      .mul(brick)
      .mul(smoothstep(0.3, 0.05, px));
    let c = s0.xyz.mul(tone.add(1));
    if (tint) c = c.mul(tint);
    c = mix(c, vec3(0.34, 0.3, 0.26), mortar.mul(0.7));
    c = mix(c, s1.xyz.mul(tone.mul(0.6).add(1)), dirt);
    c = mix(c, mix(c.mul(1.5).add(0.03), vec3(0.62, 0.55, 0.45), metal.mul(0.4)), worn).mul(
      line.mul(0.4).oneMinus(),
    );
    c = c.mul(sunFade(positionWorld.y));
    const damp = wetAt(positionWorld).toVar();
    const wet = damp.mul(up.mul(0.6).add(0.4)).toVar();
    const albedo = clamp(c.mul(wet.mul(0.42).oneMinus()), 0.012, 0.68).toVar();
    const rough = clamp(
      s2.x
        .add(d.g.sub(0.74).mul(0.7))
        .add(d.r.sub(0.5).mul(0.3))
        .add(dirt.mul(metal.mul(0.38).add(0.06)))
        .sub(worn.mul(0.14))
        .add(line.mul(0.1))
        .mul(wet.mul(0.62).oneMinus()),
      0.07,
      1,
    ).toVar();
    // bumps from the scan, the carving and the joints, all in the wall's own frame
    const bend = d.ba
      .sub(0.5)
      .mul(vec2(2, 2))
      .mul(s2.w)
      .mul(smoothstep(0.05, 0.004, px))
      .add(R.xy.sub(0.5).mul(-1.7).mul(carved))
      .toVar();
    const t = tangentOf(n);
    const b = cross(n, t);
    const nn = normalize(n.add(t.mul(bend.x)).add(b.mul(bend.y))).toVar();
    const lampUp = uplight(q.x, info.y, info.w).mul(U.lamps).mul(2.6);
    const local = glow
      .at(positionWorld.add(n.mul(0.6)), nn)
      .add(WARM.mul(lampUp))
      .add(
        streetLight(positionWorld, nn).mul(
          mix(1, roadPools(positionWorld), up.mul(smoothstep(3, 1, positionWorld.y))),
        ),
      )
      .toVar();
    // wet ground mirrors the lamps and neon baked into the grid: look along the mirrored ray at three distances, wider each time
    const eye = normalize(positionWorld.sub(cameraPosition)).toVar();
    const ray = normalize(
      eye.sub(n.mul(dot(eye, n).mul(2))).add(vec3(bend.x, 0, bend.y).mul(0.35)),
    ).toVar();
    // puddles gather in broad low spots, so read the scan blurred: sharp grain would look like peeling paint
    const low = texture(scans, q.div(83)).depth(int(1)).level(float(5)).r;
    const pool = up
      .mul(damp)
      .mul(smoothstep(0.53, 0.45, low).mul(0.85).add(0.15))
      .mul(smoothstep(12, 2, positionWorld.y))
      .toVar();
    const sheen = float(1)
      .sub(max(dot(eye.negate(), n), 0))
      .pow(4)
      .mul(0.9)
      .add(0.05);
    const mirrored = glow
      .ahead(positionWorld.add(ray.mul(4)))
      .add(glow.ahead(positionWorld.add(ray.mul(11))).mul(0.8))
      .add(glow.ahead(positionWorld.add(ray.mul(24))).mul(0.6))
      .mul(sheen)
      .mul(pool);
    // metals have no diffuse colour, so they borrow a soft share of the same light as a broad sheen
    const extra = albedo
      .mul(local)
      .mul(metal.mul(-0.45).add(1))
      .mul(info.z)
      .mul(carved.mul(R.w.sub(1)).mul(0.7).add(1));
    P.nn.assign(normalize(mix(nn, n, pool.mul(0.7))));
    P.metal.assign(metal.mul(dirt.mul(0.55).oneMinus()));
    P.extra.assign(extra.add(mirrored));
    P.rough.assign(mix(rough, 0.09, pool.mul(0.9)));
    P.ao.assign(info.z.mul(skyOpen(positionWorld, nn)).mul(carved.mul(R.w.sub(1)).mul(0.8).add(1)));
    return albedo;
  });
  // the colour slot runs first and leaves the rest in variables, so everything above is evaluated once
  m.colorNode = build();
  m.roughnessNode = P.rough;
  m.metalnessNode = P.metal;
  m.emissiveNode = P.extra;
  m.aoNode = P.ao;
  m.normalNode = cameraViewMatrix.transformDirection(P.nn);
  return m;
}
const sunFade = (y: N): N => smoothstep(60, 420, y).mul(0.12).add(0.96);
