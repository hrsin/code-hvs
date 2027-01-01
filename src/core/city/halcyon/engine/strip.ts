import { MeshStandardNodeMaterial, Vector4 } from 'three/webgpu';
import { T, type N } from './tsl';
import { skyOpen, streetLight, U } from './air';
import { hash1, slots, tangentOf, WARM, type Shared } from './solid';
import { isLit, lampTone } from './glass';
import { neighbours, sheen, skyward } from './mirror';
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
  uniformArray,
  texture,
  floor,
  fract,
  abs,
  exp,
  mix,
  max,
  smoothstep,
  fwidth,
  normalize,
  positionWorld,
  normalWorldGeometry,
  cameraPosition,
  cameraViewMatrix,
  clamp,
  dot,
  select,
} = T;
/** A column of windows between two piers, seen from more than about 150 m: one flat face, painted, melting to its average before it can shimmer. aCell.zw is metres; aux: spandrel surface, window height %, lit bias %, floor height in decimetres. */
export function stripMaterial({ scans, glow, alone }: Shared, tint?: N): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const P = slots();
  const aux = varying(attribute('aAux', 'vec4'));
  const info = varying(attribute('aInfo', 'vec4'));
  const cell = varying(attribute('aCell', 'vec4'));
  const A = uniformArray(
    SURF_NAMES.map((n) => new Vector4(...SURFACES[n].a, SURFACES[n].metal)),
    'vec4',
  );
  const B = uniformArray(
    SURF_NAMES.map((n) => {
      const s = SURFACES[n];
      return new Vector4(s.rough, s.glass ? 1 : 0, s.clean, 0);
    }),
    'vec4',
  );
  m.colorNode = Fn(() => {
    const w = cell.z;
    const fh = floor(aux.w.add(0.5)).div(10);
    const sd = floor(info.w.mul(8).add(0.5)).div(8).toVar();
    const x = cell.x.mul(w);
    const q = uv();
    const fy = q.y.div(fh).toVar();
    const k = floor(fy).toVar();
    const f = fract(fy).toVar();
    const py = fwidth(fy).toVar();
    const pxm = fwidth(x).toVar();
    const frac = aux.y.div(100);
    const far = smoothstep(0.45, 0.95, py).toVar();
    const a = f.sub(float(1).sub(frac).mul(0.62));
    const wide = smoothstep(6, 7, w)
      .mul(smoothstep(0.42, 0.5, frac))
      .toVar();
    const post = smoothstep(
      pxm.add(0.24),
      0.2,
      abs(fract(x.div(3.6)).sub(0.5))
        .sub(0.5)
        .abs()
        .mul(3.6),
    )
      .mul(smoothstep(1.2, 0.3, pxm))
      .mul(wide);
    const win = smoothstep(py.negate(), py, a)
      .mul(smoothstep(py.negate(), py, frac.sub(a)))
      .mul(post.oneMinus())
      .toVar();
    const winM = mix(win, frac, far).toVar();
    const id = int(aux.x.add(0.5));
    const sp = A.element(id).toVar();
    const how = B.element(id).toVar();
    const n = normalize(normalWorldGeometry).toVar();
    const bay = floor(q.x.sub(x).mul(2).add(0.5)).add(
      select(w.greaterThan(9), floor(x.div(3.6)), float(0)),
    );
    const room = k.mul(17.3).add(bay.mul(3.1)).add(sd.mul(7.7)).toVar();
    const floorSeed = k.add(sd.mul(13.1)).toVar();
    const run = texture(scans, vec2(q.x.div(3.1), q.y.div(46))).depth(int(1)).r;
    const grain = texture(scans, q.div(5)).depth(int(0)).toVar();
    const d = grain.r;
    const bars = smoothstep(
      0.03,
      0.05,
      abs(fract(cell.x.mul(max(1, floor(w.div(1.1).add(0.5))))).sub(0.5))
        .sub(0.5)
        .abs(),
    )
      .mul(smoothstep(0.12, 0.05, pxm))
      .add(smoothstep(0.05, 0.12, pxm).mul(0.85));
    const on = isLit(floorSeed, room, aux.z.div(100)).toVar();
    const tone = lampTone(hash1(room.add(2.2)));
    const blind = smoothstep(
      -0.05,
      0.05,
      hash1(room.add(6))
        .mul(1.4)
        .sub(a.div(max(frac, 0.1))),
    )
      .mul(0.45)
      .add(0.4);
    const light = tone
      .mul(blind)
      .mul(hash1(room.add(4)).mul(0.9).add(0.35))
      .mul(on)
      .mul(bars);
    // once floors are thinner than a pixel, show what a whole patch of them averages to
    const mean = vec3(1, 0.62, 0.3)
      .mul(U.lit)
      .mul(aux.z.div(100))
      .mul(0.34)
      .mul(
        hash1(floor(q.y.div(26)).add(bay.mul(0.7)).add(sd))
          .mul(1.5)
          .add(0.25),
      );
    const glowIn = mix(light, mean, far).mul(winM).mul(U.lamps.mul(0.8).add(0.2));
    const shade = smoothstep(0, 0.22, frac.sub(a)).mul(0.5).add(0.5);
    const v = normalize(cameraPosition.sub(positionWorld));
    const t = tangentOf(n);
    const tilt = hash1(room.add(9)).sub(0.5).mul(0.05).mul(far.oneMinus());
    const weather = how.z.mul(-1.15).add(1).max(0.08).toVar();
    let wall = sp.xyz.mul(d.sub(0.5).mul(1.1).mul(weather).add(0.92)).mul(
      float(1)
        .sub(smoothstep(0.44, 0.72, run).mul(0.4).mul(weather))
        .mul(info.z),
    );
    if (tint) wall = wall.mul(tint);
    // behind the glass between two storeys lies the floor, so those panes look darker than the windows
    wall = wall.mul(how.y.mul(-0.5).add(1));
    // big panes are never flat: what they mirror runs and ripples
    const rip = grain.ba.sub(0.5).mul(winM).mul(frac.mul(0.34)).toVar();
    const nn = normalize(n.add(t.mul(tilt.add(rip.x))).add(vec3(0, 1, 0).mul(rip.y)));
    const fres = float(1)
      .sub(max(dot(v, nn), 0))
      .pow(5);
    const here = glow
      .at(positionWorld.add(n), nn)
      .add(
        WARM.mul(exp(info.y.div(-5.5)))
          .mul(0.8)
          .mul(U.lamps),
      )
      .add(streetLight(positionWorld, nn));
    const under = exp(cell.x.min(cell.x.oneMinus()).mul(w).div(-0.45)).mul(0.45).oneMinus(); // piers either side keep the strip in their shade
    P.nn.assign(normalize(nn.add(skyward(n).mul(max(how.z, winM))))); // big sheets of coated glass mirror far more of the sky than an old sash window does
    // in a wall of coated glass the windows wear the same coat
    const big = max(smoothstep(0.42, 0.75, frac), how.z.mul(0.85)).toVar();
    const coat = winM.mul(max(big, how.y)).toVar();
    P.metal.assign(sp.w.mul(winM.oneMinus()).add(coat.mul(mix(0.62, sp.w, how.y))));
    const rough = mix(
      how.x.add(smoothstep(0.25, 1.4, pxm).mul(how.z).mul(0.16)),
      mix(0.08, 0.3, far),
      winM,
    ).toVar();
    P.rough.assign(rough);
    const near = neighbours(
      alone,
      positionWorld,
      nn,
      v.negate(),
      rough,
      max(pxm, py.mul(fh)),
    ).toVar();
    const shown = near.a.mul(smoothstep(0.35, 0.8, P.metal)).toVar();
    P.ao.assign(info.z.mul(skyOpen(positionWorld, nn)).mul(under).mul(shown.mul(0.9).oneMinus()));
    const alb = clamp(
      mix(
        wall,
        mix(
          mix(
            vec3(0.018, 0.024, 0.028),
            vec3(0.3, 0.4, 0.42).mul(hash1(room.add(11)).mul(0.35).add(0.75)),
            big,
          ),
          sp.xyz,
          how.y,
        ),
        winM,
      ),
      0.01,
      0.65,
    ).toVar();
    P.extra.assign(
      glowIn
        .mul(shade)
        .mul(fres.oneMinus())
        .mul(1.15)
        .add(
          near.rgb
            .mul(shown.div(max(near.a, 0.01)))
            .mul(sheen(alb, nn, v.negate()))
            .mul(under),
        )
        .add(alb.mul(here).mul(under).mul(coat.mul(0.8).oneMinus())),
    );
    return alb;
  })();
  m.roughnessNode = P.rough;
  m.metalnessNode = P.metal;
  m.emissiveNode = P.extra;
  m.aoNode = P.ao;
  m.normalNode = cameraViewMatrix.transformDirection(P.nn);
  return m;
}
