import { type N, T } from '../../engine/tsl';
import { DECK, STRIP } from '../../city/marks/deck/plan';
import { streetLight, U } from '../../engine/air';
import type { Shared } from '../../engine/solid';
import { MeshPhysicalNodeMaterial } from 'three/webgpu';
import { CAR } from './running-gear';

const {
  normalize,
  positionWorld,
  cameraPosition,
  normalWorld,
  dot,
  float,
  max,
  vec2,
  fwidth,
  smoothstep,
  abs,
  step,
  varying,
  attribute,
  property,
  Fn,
  positionLocal,
  normalLocal,
  floor,
  select,
  texture,
  sin,
  mix,
  vec3,
  min,
  fract,
  cross,
  length,
  atan,
  transformNormalToView,
} = T;

/** The two long workshop lights, mirrored: where the reflected ray meets the height they hang at. No screen or probe reflection is sharp enough to show them. */
const mirrored = (): N => {
  const v = normalize(positionWorld.sub(cameraPosition));
  const n = normalize(normalWorld);
  const r = v.sub(n.mul(dot(v, n).mul(2)));
  const t = float(DECK.at[1] + STRIP.y)
    .sub(positionWorld.y)
    .div(max(r.y, 0.04));
  const q = positionWorld.xz.add(r.xz.mul(t)).sub(vec2(DECK.at[0], DECK.at[2]));
  const soft = max(fwidth(q.x), 0.05).clamp(0.05, 0.6);
  const lit = smoothstep(
    soft.add(STRIP.wide),
    float(STRIP.wide).sub(soft.mul(0.5)).max(0),
    abs(abs(q.x).sub(STRIP.x)),
  )
    .mul(smoothstep(STRIP.half + 0.25, STRIP.half - 0.25, abs(q.y)))
    .mul(step(0.04, r.y));
  const edge = float(1).sub(dot(v, n).negate().clamp(0, 1)).pow(5).mul(0.92).add(0.05);
  return U.lampGlow.mul(lit).mul(edge).mul(20);
};

/** Everything on the car but its lettering: wrap, enamel, carbon, rubber, machined metal and cloth, told apart by a number carried on each vertex. */
export function skin({ scans, glow }: Shared): MeshPhysicalNodeMaterial {
  const m = new MeshPhysicalNodeMaterial({ clearcoat: 1, clearcoatRoughness: 0.05 });
  const s = varying(attribute('aSurf', 'vec4'));
  const tint = varying(attribute('color', 'vec3'));
  const P = {
    rough: property('float'),
    metal: property('float'),
    coat: property('float'),
    light: property('vec3'),
    n: property('vec3'),
  } as Record<string, N>;
  m.colorNode = Fn(() => {
    const p = positionLocal.toVar();
    const n = normalize(normalLocal).toVar();
    const k = floor(s.w.add(0.5)).toVar();
    const is = (v: number): N => k.equal(v);
    const px = max(fwidth(p.x), max(fwidth(p.y), fwidth(p.z))).toVar();
    const an = abs(n).toVar();
    const q = select(
      an.x.greaterThan(max(an.y, an.z)),
      p.zy,
      select(an.y.greaterThan(an.z), p.xz, p.xy),
    ).toVar();
    const grime = texture(scans, q.div(0.9)).depth(5).toVar();
    const fine = texture(scans, q.div(0.21)).depth(2).toVar();
    const c = tint.toVar();
    const rough = s.x.toVar();
    const metal = s.y.toVar();
    const coat = float(0).toVar();
    const nn = n.toVar();
    // the wrap: coral into red, white over the nose, black belly with a pinstripe, and the gaps between body panels
    const along = smoothstep(-1.2, 0.9, p.z.add(p.y.mul(0.5)).add(sin(p.z.mul(9)).mul(0.06)));
    const wrap = mix(vec3(0.87, 0.125, 0.042), vec3(0.69, 0.021, 0.068), along).toVar();
    wrap.assign(
      mix(
        wrap,
        vec3(0.8, 0.79, 0.77),
        step(0, p.y.sub(smoothstep(-1.35, -0.45, p.z).mul(0.33).add(0.255))).mul(
          step(p.z, p.y.mul(0.16).sub(0.5)),
        ),
      ),
    );
    const low = smoothstep(-0.6, 0.6, p.z).mul(0.03).toVar();
    wrap.assign(mix(wrap, vec3(0.012), step(p.y, low.add(0.155))));
    wrap.assign(mix(wrap, vec3(0.8), step(abs(p.y.sub(low).sub(0.165)), 0.004)));
    const gap = min(
      abs(p.z.add(0.5)),
      min(
        abs(p.z.sub(0.47)),
        min(abs(p.z.add(1.12)), abs(p.z.sub(0.02)).add(step(0.34, abs(p.x)).oneMinus())),
      ),
    );
    wrap.mulAssign(float(1).sub(smoothstep(px.add(0.0024), 0.0012, gap).mul(0.86)));
    const painted = is(-2).or(is(-3)).toVar();
    c.assign(select(is(-2), wrap, c));
    coat.assign(select(painted, 1, 0));
    rough.assign(select(painted, float(0.3).add(grime.g.sub(0.7).mul(0.2)), rough));
    // two-by-two twill: each tow a few millimetres wide, leaning its shine one way or the other, melting to an average before it can shimmer
    const w = q.div(0.0052);
    const cell = floor(w);
    const over = step(2, cell.x.add(cell.y).mod(4)).toVar();
    const tow = fract(w).sub(0.5);
    const show = smoothstep(0.004, 0.0014, px).toVar();
    const carbon = is(7).toVar();
    const t = normalize(cross(vec3(0.13, 1, 0.21), n));
    const b = cross(n, t);
    nn.assign(
      select(
        carbon,
        normalize(
          n.add(
            mix(t, b, over)
              .mul(mix(tow.x, tow.y, over))
              .mul(0.5)
              .mul(show),
          ),
        ),
        nn,
      ),
    );
    c.assign(
      select(
        carbon,
        mix(vec3(0.021, 0.022, 0.024), mix(vec3(0.012), vec3(0.034, 0.036, 0.04), over), show),
        c,
      ),
    );
    rough.assign(select(carbon, 0.4, rough));
    metal.assign(select(carbon, 0.35, metal));
    coat.assign(select(carbon, 0.9, coat));
    // rubber: polished wall, tread scrubbed into grain across the direction of travel, with pick-up from the track
    const axle = select(p.z.lessThan(0), float(CAR.front), float(CAR.rear));
    const wy = p.y.sub(CAR.r);
    const wz = p.z.sub(axle);
    const r = length(vec2(wy, wz)).toVar();
    const tread = smoothstep(0.2255, 0.232, r).toVar();
    const turn = atan(wy, wz);
    const scrub = texture(scans, vec2(p.x.mul(7), turn.mul(1.1))).depth(5).r;
    const lines = sin(turn.mul(310).add(scrub.mul(16)))
      .mul(0.5)
      .add(0.5);
    const wear = abs(p.x.abs().sub(CAR.track)).div(0.09);
    c.assign(
      select(
        is(-4),
        mix(
          vec3(0.02),
          mix(
            vec3(0.026, 0.025, 0.024),
            vec3(0.062, 0.057, 0.052),
            scrub.mul(lines.mul(0.5).add(0.6)).mul(smoothstep(1, 0.4, wear)),
          ),
          tread,
        ),
        c,
      ),
    );
    rough.assign(select(is(-4), mix(0.56, 0.94, tread), rough));
    // turned metal, and webbing woven in a fine diagonal
    c.assign(select(is(5), c.mul(fine.r.mul(0.5).add(0.76)), c));
    rough.assign(select(is(5), rough.add(fine.r.sub(0.5).mul(0.3)), rough));
    const web = sin(q.x.add(q.y).mul(1900))
      .mul(0.16)
      .mul(smoothstep(0.0016, 0.0006, px))
      .add(0.95);
    c.assign(select(is(9), c.mul(web), c));
    rough.assign(select(is(9), 0.93, rough));
    // track dust gathers low and towards the tail
    const dust = smoothstep(0.44, 0.08, p.y)
      .mul(smoothstep(-0.9, 1.1, p.z).mul(0.7).add(0.3))
      .mul(smoothstep(0.42, 0.66, grime.r))
      .mul(select(is(-4), 0.35, 0.62))
      .toVar();
    c.assign(mix(c, vec3(0.16, 0.135, 0.11), dust.mul(0.5)));
    rough.assign(mix(rough, 0.85, dust.mul(0.6)));
    coat.mulAssign(dust.mul(0.75).oneMinus());
    const here = glow.at(positionWorld, normalWorld).add(streetLight(positionWorld, normalWorld));
    P.rough.assign(rough.clamp(0.05, 1));
    P.metal.assign(metal);
    P.coat.assign(coat);
    P.n.assign(nn);
    P.light.assign(
      tint
        .mul(s.z)
        .mul(2.4)
        .add(c.mul(here).mul(metal.mul(-0.4).add(1)).mul(0.8))
        .add(mirrored().mul(coat)),
    );
    return select(s.z.greaterThan(0), c.mul(0.25), c);
  })();
  m.roughnessNode = P.rough;
  m.metalnessNode = P.metal;
  m.clearcoatNode = P.coat;
  m.emissiveNode = P.light;
  m.aoNode = float(0.55);
  /* it stands under a roof: only a slice of sky reaches it */ m.normalNode = transformNormalToView(
    P.n,
  );
  return m;
}
