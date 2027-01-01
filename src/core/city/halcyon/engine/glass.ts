import { MeshStandardNodeMaterial, Vector4 } from 'three/webgpu';
import { T, type N } from './tsl';
import { skyOpen, U } from './air';
import { neighbours, sheen, skyward } from './mirror';
import { GLAZES } from '../city/glaze';
import { hash1, hash2, slots, tangentOf, WARM, type Shared } from './solid';
const {
  Fn,
  attribute,
  varying,
  vec2,
  vec3,
  float,
  texture,
  int,
  floor,
  fract,
  abs,
  exp,
  sin,
  dot,
  mix,
  max,
  min,
  smoothstep,
  step,
  fwidth,
  select,
  normalize,
  positionWorld,
  normalWorldGeometry,
  cameraPosition,
  cameraViewMatrix,
  clamp,
  length,
  uniformArray,
} = T;
/** Lamp colours from 2,700 to 5,000 K, with a rare coloured one. */
export const lampTone = Fn(([r]: N[]) =>
  mix(
    mix(vec3(1, 0.5, 0.17), vec3(1, 0.66, 0.34), r),
    vec3(0.95, 0.88, 0.74),
    smoothstep(0.78, 0.95, r),
  ).mul(select(r.greaterThan(0.988), vec3(0.4, 0.95, 0.8), vec3(1))),
);
/** Is the light on? Whole office floors go together, homes are scattered. `bias` leans one building brighter or darker. */
export const isLit = Fn(([floorSeed, roomSeed, bias]: N[]) => {
  const p = U.lit.mul(bias);
  return max(
    step(2.5, bias),
    max(
      step(hash1(floorSeed.add(0.31)), p.mul(0.3)).mul(step(hash1(roomSeed.mul(1.7)), 0.86)),
      step(hash1(roomSeed), p.mul(0.8)),
    ),
  );
});
/** A real opening: frame, tilted panes that mirror the city, and a furnished room worked out by tracing the view ray into a box. */
export function glassMaterial({ scans, glow, alone }: Shared): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const P = slots();
  const aux = varying(attribute('aAux', 'vec4'));
  const info = varying(attribute('aInfo', 'vec4'));
  const cell = varying(attribute('aCell', 'vec4'));
  const coats = uniformArray(
    GLAZES.map((g) => new Vector4(...g)),
    'vec4',
  ) as N;
  m.colorNode = Fn(() => {
    const w = cell.z;
    const h = cell.w;
    const x = cell.x.mul(w).toVar();
    const y = cell.y.mul(h).toVar();
    const px = max(fwidth(x), fwidth(y)).toVar();
    const near = smoothstep(0.35, 0.06, px).toVar();
    const fine = smoothstep(0.03, 0.01, px).toVar();
    const seed = floor(aux.z.add(0.5))
      .add(floor(aux.w.add(0.5)).mul(256))
      .toVar();
    const fl = floor(info.w.add(0.5)).toVar();
    const rnd = (k: number): N => hash1(seed.mul(0.0137).add(k * 3.17));
    // the byte holds the glazing bars and, above them, which coating the pane wears
    const code = floor(aux.y.add(0.5));
    const style = code.mod(2);
    const coat = coats.element(int(code.div(2))).toVar();
    // glazing bars: tall lights with a transom, or a steel grid
    const nx = max(1, floor(w.div(select(style.equal(1), 0.62, 1.15)).add(0.5)));
    const ny = max(1, floor(h.div(select(style.equal(1), 0.8, 1.9)).add(0.5)));
    const gx = fract(cell.x.mul(nx));
    const gy = fract(cell.y.mul(ny));
    const bar = min(min(gx, gx.oneMinus()).mul(w.div(nx)), min(gy, gy.oneMinus()).mul(h.div(ny)));
    const rim = min(min(x, w.sub(x)), min(y, h.sub(y)));
    const frame = max(smoothstep(px.add(0.085), 0.075, rim), smoothstep(px.add(0.032), 0.026, bar))
      .mul(smoothstep(0.5, 0.1, px))
      .toVar();
    const pane = floor(vec2(cell.x.mul(nx), cell.y.mul(ny)));
    const n = normalize(normalWorldGeometry).toVar();
    const t = tangentOf(n).toVar();
    const v = normalize(positionWorld.sub(cameraPosition)).toVar();
    const tilt = vec2(hash2(pane.add(seed.mul(0.71))), hash2(pane.add(seed.mul(1.31)).add(9)))
      .sub(0.5)
      .mul(0.035);
    const wave = texture(scans, vec2(x, y).add(seed).div(5)).depth(int(0)).ba.sub(0.5).mul(0.035);
    const nn = normalize(
      n.add(t.mul(tilt.x.add(wave.x))).add(vec3(0, 1, 0).mul(tilt.y.add(wave.y))),
    ).toVar();
    // the room behind, in metres: x along the wall, y up, z inwards
    const D = mix(3.6, 6.5, rnd(1));
    const x0 = float(-0.7);
    const x1 = w.add(0.7);
    const y0 = float(-0.85);
    const y1 = h.add(0.4);
    const r = vec3(dot(v, t), v.y, dot(v, n).negate().max(0.02)).toVar();
    const tx = select(r.x.greaterThan(0), x1.sub(x), x0.sub(x)).div(
      select(abs(r.x).lessThan(1e-4), float(1e-4), r.x),
    );
    const ty = select(r.y.greaterThan(0), y1.sub(y), y0.sub(y)).div(
      select(abs(r.y).lessThan(1e-4), float(1e-4), r.y),
    );
    const tz = D.div(r.z);
    const tm = min(tx, min(ty, tz)).toVar();
    const hit = vec3(x, y, 0).add(r.mul(tm)).toVar();
    const back = step(tz, tm.add(1e-3));
    const ceil = step(ty, tm.add(1e-3)).mul(step(0, r.y));
    const ground = step(ty, tm.add(1e-3)).mul(step(r.y, 0));
    const tone = lampTone(rnd(2)).toVar();
    const paper = mix(
      vec3(0.5, 0.4, 0.28),
      mix(vec3(0.28, 0.36, 0.33), vec3(0.45, 0.24, 0.18), rnd(3)),
      rnd(4),
    );
    const stripe = smoothstep(0.35, 0.5, abs(fract(hit.x.add(hit.z).mul(2.2)).sub(0.5)))
      .mul(0.14)
      .add(0.93);
    // furniture against the back wall: cupboards, shelves and pictures of differing height
    const fx = floor(hit.x.mul(0.85).add(seed));
    const fh = hash1(fx).mul(1.9).sub(0.75);
    const piece = back.mul(step(hit.y, fh));
    const pic = back
      .mul(step(0.62, hash1(fx.add(5))))
      .mul(step(abs(fract(hit.x.mul(0.85).add(seed)).sub(0.5)), 0.3))
      .mul(step(abs(hit.y.sub(1.45)), 0.36));
    const door = back
      .mul(step(0.8, hash1(fx.add(8))))
      .mul(step(hit.y, 1.5))
      .mul(step(abs(fract(hit.x.mul(0.85).add(seed)).sub(0.5)), 0.4));
    let wall = mix(paper.mul(stripe), vec3(0.68, 0.62, 0.52), ceil);
    wall = mix(wall, vec3(0.14, 0.085, 0.05), ground);
    wall = mix(wall, vec3(0.13, 0.075, 0.045).mul(hash1(fx.add(3)).add(0.5)), piece);
    wall = mix(wall, vec3(0.25, 0.2, 0.16), pic);
    wall = mix(wall, vec3(0.75, 0.55, 0.3), door.mul(0.7));
    const L = vec3(
      w.mul(rnd(5).mul(0.6).add(0.2)),
      mix(y1.sub(0.45), float(0.75), step(0.6, rnd(6))),
      D.mul(0.55),
    );
    const dl = hit.sub(L);
    const fall = float(1).div(dot(dl, dl).mul(0.55).add(0.35));
    const lx = vec3(x, y, 0)
      .add(r.mul(L.z.div(r.z)))
      .sub(L);
    const bulb = exp(dot(lx.xy, lx.xy).mul(-26)).mul(step(L.z, tm.mul(r.z).add(0.05)));
    const room = wall.mul(tone).mul(fall.mul(1.5).add(0.22)).add(tone.mul(bulb).mul(3.2)).toVar();
    // someone standing a little way in, in a few rooms, swaying slowly
    const pz = float(1.5);
    const ph = vec3(x, y, 0).add(r.mul(pz.div(r.z)));
    const sx = ph.x.sub(w.mul(rnd(7))).sub(sin(U.time.mul(0.23).add(seed)).mul(0.22));
    const sy = ph.y.add(0.85);
    const body = smoothstep(
      0.03,
      -0.03,
      max(abs(sx).sub(mix(0.25, 0.17, smoothstep(0.9, 0.2, sy))), sy.sub(1.42)),
    );
    const head = smoothstep(0.02, -0.02, length(vec2(sx, sy.sub(1.6))).sub(0.115));
    room.mulAssign(
      float(1).sub(
        max(body, head)
          .mul(step(0.86, rnd(8)))
          .mul(0.88)
          .mul(step(pz, tm.mul(r.z))),
      ),
    );
    // curtains and slatted blinds hang just inside the glass
    const drop = select(rnd(9).greaterThan(0.45), rnd(10).mul(0.85), float(0)).mul(h);
    const bl = step(h.sub(y), drop);
    const slat = smoothstep(0.1, 0.4, abs(fract(y.mul(14)).sub(0.5)))
      .mul(fine)
      .add(fine.oneMinus().mul(0.6));
    const cw = select(rnd(11).greaterThan(0.5), rnd(12).mul(0.24).add(0.05), float(0)).mul(w);
    const cur = step(min(x, w.sub(x)), cw);
    const fold = sin(x.mul(38)).mul(0.22).add(0.7);
    const cloth = mix(vec3(0.8, 0.66, 0.46), vec3(0.62, 0.24, 0.16), rnd(13));
    room.assign(mix(room, tone.mul(0.42).mul(slat.mul(0.75).add(0.12)), bl.mul(0.9)));
    room.assign(mix(room, tone.mul(cloth).mul(fold).mul(0.5), cur));
    const on = isLit(fl, seed.mul(0.013).add(fl), floor(aux.x.add(0.5)).div(100)).toVar();
    const dusk = vec3(0.02, 0.024, 0.032).mul(wall);
    const inside = mix(
      dusk,
      mix(tone.mul(0.42), room, near.mul(0.85).add(0.15))
        .mul(rnd(14).mul(0.9).add(0.45))
        .mul(select(aux.x.greaterThan(250), 2.2, 1)),
      on.mul(U.lamps.mul(0.75).add(0.25)),
    );
    const fres = float(1)
      .sub(max(dot(v.negate(), nn), 0))
      .pow(5)
      .mul(0.9)
      .add(0.07);
    const grime = exp(y.div(-0.18))
      .mul(0.5)
      .add(exp(h.sub(y).div(-0.12)).mul(0.35))
      .mul(0.5)
      .toVar();
    const steel = select(style.equal(1), vec3(0.05, 0.075, 0.065), vec3(0.2, 0.125, 0.06));
    const up = exp(info.y.div(-5.5)).mul(0.8).mul(U.lamps);
    const lightHere = glow.at(positionWorld.add(n.mul(0.6)), nn).add(WARM.mul(up));
    P.nn.assign(normalize(mix(nn, n, frame).add(skyward(n).mul(coat.w))));
    P.rough.assign(mix(grime.mul(0.4).add(0.045), 0.5, frame));
    P.metal.assign(mix(coat.w, 0, frame));
    const base = mix(vec3(0.02, 0.026, 0.028).add(grime.mul(0.09)), coat.xyz, coat.w).toVar();
    const near2 = neighbours(alone, positionWorld, nn, v, float(0.06), px).toVar();
    const shown = near2.a.mul(frame.oneMinus()).mul(info.z).toVar();
    const around = near2.rgb.mul(sheen(mix(vec3(0.04), coat.xyz, coat.w), nn, v)).mul(info.z);
    P.ao.assign(
      mix(skyOpen(positionWorld, nn).mul(1.05), 0.6, frame)
        .min(1)
        .mul(info.z)
        .mul(shown.mul(0.9).oneMinus()),
    );
    P.extra.assign(
      mix(
        inside.mul(fres.oneMinus()).mul(grime.oneMinus()).mul(1.25).add(around),
        steel.mul(lightHere),
        frame,
      ),
    );
    return clamp(mix(base, steel, frame), 0.004, 0.6);
  })();
  m.roughnessNode = P.rough;
  m.metalnessNode = P.metal;
  m.emissiveNode = P.extra;
  m.aoNode = P.ao;
  m.normalNode = cameraViewMatrix.transformDirection(P.nn);
  return m;
}
