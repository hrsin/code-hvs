import {
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  DoubleSide,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
} from 'three/webgpu';
import { T, type N } from '../../engine/tsl';
import { skyOpen, streetLight, U } from '../../engine/air';
const {
  Fn,
  attribute,
  varying,
  vec2,
  vec3,
  float,
  sin,
  cos,
  abs,
  mix,
  step,
  smoothstep,
  length,
  normalize,
  uv,
  positionGeometry,
  positionPrevious,
  positionWorld,
  transformNormalToView,
  faceDirection,
  atan,
} = T;
type RGB = [number, number, number];
/** Cloth in the wind. A `flag` streams from a pole on its left edge; a `banner` or a `sheet` hangs from its top edge. `at` is the fixed corner or the middle of the top. */
export interface Cloth {
  kind: 'flag' | 'banner' | 'sheet';
  at: [number, number, number];
  turn: number;
  w: number;
  h: number;
  a: RGB;
  b: RGB;
}
const KIND = { flag: 0, banner: 1, sheet: 2 } as const;
/** Every flag, banner and bedsheet in the city as one draw. The sun shines through them a little. */
export class Cloths {
  readonly mesh: Mesh;
  private bin: { dispose(): void }[];
  constructor(list: readonly Cloth[]) {
    const p = new PlaneGeometry(1, 1, 14, 8);
    const g = new InstancedBufferGeometry();
    g.index = p.index;
    for (const [k, a] of Object.entries(p.attributes)) g.setAttribute(k, a);
    g.instanceCount = list.length;
    const put = (k: string, f: (c: Cloth, i: number) => number[]) =>
      g.setAttribute(k, new InstancedBufferAttribute(new Float32Array(list.flatMap(f)), 4));
    put('aAt', (c) => [...c.at, c.turn]);
    put('aFit', (c, i) => [c.w, c.h, KIND[c.kind], (i * 0.618) % 1]);
    put('aOne', (c) => [...c.a, 0]);
    put('aTwo', (c) => [...c.b, 0]);
    const at = attribute('aAt', 'vec4');
    const fit = attribute('aFit', 'vec4');
    const flag = step(fit.z, 0.5);
    const u = positionGeometry.x.add(0.5);
    const v = float(0.5).sub(positionGeometry.y);
    /** Depth of the folds at a point: they run away from the fixed edge and grow with distance from it. */
    const fold = (time: N, a: N, b: N): N => {
      const ph = fit.w.mul(40);
      const gust = sin(time.mul(0.37).add(ph)).mul(0.3).add(0.8);
      return mix(
        sin(b.mul(2.6).sub(time.mul(1.5)).add(a.mul(2)).add(ph))
          .mul(b)
          .mul(0.11)
          .add(sin(a.mul(9).add(ph)).mul(0.035).mul(b))
          .mul(fit.y),
        sin(a.mul(8.5).sub(time.mul(5.2)).add(b.mul(1.2)).add(ph))
          .mul(a.pow(0.8))
          .mul(0.13)
          .mul(fit.x),
        flag,
      ).mul(gust);
    };
    const place = (q: N): N => {
      const c = cos(at.w);
      const s = sin(at.w);
      return vec3(q.x.mul(c).add(q.z.mul(s)), q.y, q.z.mul(c).sub(q.x.mul(s)));
    };
    const put3 = (time: N): N => {
      const droop = flag.mul(u.mul(u)).mul(fit.y).mul(0.16);
      return place(
        vec3(
          mix(u.sub(0.5), u.mul(0.95), flag).mul(fit.x),
          v.mul(fit.y).add(droop).negate(),
          fold(time, u, v),
        ),
      ).add(at.xyz);
    };
    const m = new MeshStandardNodeMaterial({ side: DoubleSide });
    m.positionNode = Fn(() => {
      positionPrevious.assign(put3(U.before));
      return put3(U.time);
    })();
    const e = 0.03;
    const dx = fold(U.time, u.add(e), v)
      .sub(fold(U.time, u, v))
      .div(fit.x.mul(e));
    const dy = fold(U.time, u, v)
      .sub(fold(U.time, u, v.add(e)))
      .div(fit.y.mul(e));
    const n = normalize(varying(place(vec3(dx.negate(), dy.negate(), 1)))).mul(faceDirection);
    // flags: two bands and a star of rays; banners: a chevron ladder with a gold hem; sheets: plain
    const seen = varying(fit.xyz);
    const kind = seen.z;
    const q = uv();
    const one = varying(attribute('aOne', 'vec4').rgb);
    const two = varying(attribute('aTwo', 'vec4').rgb);
    const c = q.sub(vec2(0.5, 0.5)).mul(vec2(seen.x.div(seen.y), 1));
    const r = length(c);
    const star = step(r, sin(atan(c.y, c.x).mul(8)).mul(0.07).add(0.24));
    const bar = step(0.5, abs(q.y.sub(0.5)).mul(2.6).add(0));
    const w = q.y.mul(5).add(abs(q.x.sub(0.5)).mul(1.6));
    const chev = smoothstep(0.02, 0, abs(w.fract().sub(0.5)).sub(0.16))
      .mul(step(0.12, q.y))
      .mul(step(q.y, 0.7));
    const emblem = step(length(q.sub(vec2(0.5, 0.84)).mul(seen.xy).div(seen.x)), 0.3);
    const col = mix(
      mix(mix(one, two, bar), vec3(0.62, 0.42, 0.13), star),
      mix(mix(one, two, chev.max(emblem)), vec3(0.62, 0.42, 0.13), step(q.y, 0.05)),
      step(0.5, kind),
    );
    const cloth = mix(col, one, step(1.5, kind));
    m.normalNode = transformNormalToView(n);
    m.colorNode = cloth;
    m.roughnessNode = float(0.88);
    m.aoNode = skyOpen(positionWorld, vec3(0, 0.3, 0));
    m.emissiveNode = cloth.mul(
      streetLight(positionWorld, n)
        .add(U.sun.mul(smoothstep(60, 220, positionWorld.y)).mul(0.22))
        .add(vec3(0.2, 0.16, 0.12).mul(U.lamps)),
    );
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.bin = [p, g, m];
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.mesh.removeFromParent();
  }
}
