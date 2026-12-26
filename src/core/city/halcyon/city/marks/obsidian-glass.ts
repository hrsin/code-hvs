import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  DoubleSide,
  MeshStandardNodeMaterial,
  type Texture,
  TubeGeometry,
  Vector3,
} from 'three/webgpu';
import type { P3 } from '../kit';
import { at, plan, TOWER } from './obsidian-plan';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type N, T } from '../../engine/tsl';
import { hash1, tangentOf } from '../../engine/solid';
import { skyOpen, streetLight, U } from '../../engine/air';

const {
  property,
  Fn,
  uv,
  normalize,
  normalWorldGeometry,
  floor,
  fract,
  fwidth,
  smoothstep,
  max,
  mix,
  abs,
  texture,
  int,
  vec2,
  vec3,
  cameraPosition,
  positionWorld,
  dot,
  sin,
  float,
  cameraViewMatrix,
} = T;

/** Lines of light: up the four edges, along the cut of the crown, and round the room's storey. */
export function threads(): BufferGeometry {
  const out: BufferGeometry[] = [];
  const add = (p: P3[], r: number, kind: number): void => {
    const g = new TubeGeometry(
      new CatmullRomCurve3(
        p.map((v) => new Vector3(...v)),
        false,
        'centripetal',
      ),
      p.length * 2,
      r,
      6,
    );
    const n = g.attributes.position!.count;
    const a = new Float32Array(n * 2);
    const q = g.attributes.uv!;
    let L = 0;
    for (let i = 1; i < p.length; i++) {
      L += Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1], p[i]![2] - p[i - 1]![2]);
    }
    for (let i = 0; i < n; i++) a.set([q.getX(i) * L, kind], i * 2);
    g.setAttribute('aRun', new BufferAttribute(a, 2));
    g.deleteAttribute('uv');
    out.push(g.toNonIndexed());
  };
  for (let e = 0; e < 4; e++) {
    const a = Math.PI / 4 + (e * Math.PI) / 2;
    for (const [y0, y1, n] of [
      [10, TOWER.floor - 1.4, 110],
      [TOWER.floor + TOWER.storey + 1.4, TOWER.roof, 24],
    ] as const) {
      add(
        Array.from({ length: n + 1 }, (_, i) => at(a, y0 + ((y1 - y0) * i) / n, 0.34)),
        0.13,
        0,
      );
    }
    for (const o of [0.34, -0.34]) {
      add(
        Array.from({ length: 47 }, (_, i) =>
          at(a + o + (i / 46) * 0.5 * Math.sign(o), 90 + i * 8.1, 0.2),
        ),
        0.06,
        1,
      );
    }
  }
  add(
    Array.from({ length: 61 }, (_, i) => {
      const a = (i / 60) * Math.PI * 2;
      const y = TOWER.roof + 4 + (TOWER.top - TOWER.roof - 4) * (a / (Math.PI * 2)) ** 1.4;
      return at(a, y, 0.05);
    }),
    0.16,
    0,
  );
  for (const y of [TOWER.floor - 0.62, TOWER.floor + TOWER.storey + 0.62]) {
    add(
      Array.from({ length: 81 }, (_, i) => {
        const [x, z] = plan((i / 80) * Math.PI * 2, TOWER.half + 1.62, 16);
        return [TOWER.x + x, y, TOWER.z + z] as P3;
      }),
      0.06,
      2,
    );
  }
  return mergeGeometries(out)!;
}

/** Black mirror glass in storeys and panes. Every pane hangs a hair out of true, so the reflection breaks from one to the next; a few rooms are lit. */
export function glass(scans: Texture): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide });
  const P = {
    n: property('vec3'),
    rough: property('float'),
    glow: property('vec3'),
    ao: property('float'),
  } as Record<string, N>;
  m.colorNode = Fn(() => {
    const q = uv().toVar();
    const n = normalize(normalWorldGeometry).toVar();
    const FH = 4.05;
    const PW = 2.35;
    const fy = q.y.div(FH).toVar();
    const fx = q.x.div(PW).toVar();
    const row = floor(fy).toVar();
    const col = floor(fx).toVar();
    const f = fract(fy);
    const g = fract(fx);
    const py = fwidth(fy).toVar();
    const pxx = fwidth(fx).toVar();
    const id = row.mul(57.3).add(col.mul(3.7)).toVar();
    const near = smoothstep(0.5, 0.12, max(py, pxx)).toVar();
    // the floor slab shows as a matt band, the joints as fine lines; both melt to their average before they can shimmer
    const band = mix(
      0.13,
      smoothstep(py, py.negate(), f.sub(0.13)),
      smoothstep(0.7, 0.25, py),
    ).toVar();
    const joint = mix(
      0.05,
      smoothstep(pxx.mul(1.2).add(0.012), 0.004, abs(g.sub(0.5)).sub(0.5).abs()),
      smoothstep(0.25, 0.06, pxx),
    ).toVar();
    const rip = texture(scans, q.div(9)).depth(int(0)).ba.sub(0.5);
    const t = tangentOf(n);
    const tilt = vec2(hash1(id).sub(0.5), hash1(id.add(5.1)).sub(0.5))
      .mul(0.034)
      .mul(near.mul(0.75).add(0.25))
      .add(rip.mul(0.03).mul(near));
    P.n.assign(normalize(n.add(t.mul(tilt.x)).add(vec3(0, 1, 0).mul(tilt.y))));
    P.rough.assign(mix(mix(0.13, 0.05, near), 0.55, max(band, joint).mul(0.9)));
    // lamps behind the glass: whole stretches of a floor at a time, warm, dim and deep in the room
    const zone = hash1(row.mul(9.1).add(floor(col.div(5)).mul(2.3)));
    const on = smoothstep(0.86, 0.9, zone).mul(smoothstep(0.12, 0.3, hash1(id.add(2.7))));
    const deep = smoothstep(0.98, 0.5, f).mul(smoothstep(0.1, 0.3, f));
    const v = normalize(cameraPosition.sub(positionWorld));
    const face = max(dot(v, n), 0);
    const lit = vec3(1, 0.66, 0.36)
      .mul(on.mul(deep).mul(near).add(near.oneMinus().mul(0.05)))
      .mul(face.mul(0.8).add(0.1))
      .mul(U.lamps)
      .mul(0.55);
    // every ninth floor a hairline of light runs right round
    const line = smoothstep(0.5, 0.1, py)
      .mul(smoothstep(py.mul(1.3).add(0.035), py.mul(0.3).add(0.012), abs(f.sub(0.07))))
      .mul(smoothstep(0.5, 0.4, abs(fract(row.div(9)).sub(0.05)).mul(9)));
    const glow = vec3(0.45, 0.86, 1)
      .mul(line)
      .mul(0.75)
      .mul(U.lamps.mul(0.9).add(0.1))
      .mul(
        sin(q.x.mul(0.05).sub(U.time.mul(0.7)))
          .mul(0.35)
          .add(0.65),
      );
    const base = mix(vec3(0.1, 0.112, 0.13), vec3(0.018, 0.019, 0.021), max(band, joint)).toVar();
    P.ao.assign(skyOpen(positionWorld, n));
    P.glow.assign(lit.add(glow).add(base.mul(streetLight(positionWorld, P.n)).mul(0.7)));
    return base;
  })();
  m.metalnessNode = float(0.96);
  m.roughnessNode = P.rough;
  m.emissiveNode = P.glow;
  m.aoNode = P.ao;
  m.normalNode = cameraViewMatrix.transformDirection(P.n);
  return m;
}
