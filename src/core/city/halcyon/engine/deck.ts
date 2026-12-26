import { T, type N } from './tsl';
import { airAt, U } from './air';
import type { Data3DTexture } from 'three/webgpu';
const {
  Fn,
  vec3,
  float,
  exp,
  max,
  min,
  mix,
  smoothstep,
  dot,
  texture3D,
  Loop,
  If,
  Break,
  int,
  length,
  select,
  abs,
} = T;

/** Bottom and top of the cloud the arrival drops through, in metres. The tallest crowns break through it; the Herald stands clear above. */
export const LOW = 455;
export const HIGH = 610;
/** Longest step inside the cloud, and how many. It is dense, so a ray is spent long before they run out. */
const STEP = 27;
const COUNT = 40;

/**
 * A layer of cloud you can fly through: marched per pixel, so towers stand in it and the lens passes into it without a seam.
 * It exists only while `U.deck` is above zero, which is during the arrival. At any other time it costs one comparison.
 */
export function cloudDeck(noise: Data3DTexture): (eye: N, end: N, picture: N, jitter: N) => N {
  const density = Fn(([p, fine, eye]: N[]) => {
    const h = p.y
      .sub(LOW)
      .div(HIGH - LOW)
      .toVar();
    const q = p.add(vec3(U.time.mul(9), 0, U.time.mul(4))).toVar();
    // long swells set how high the top reaches; smaller billows are carved out of it
    const swell = texture3D(noise, vec3(q.x, 0, q.z).div(vec3(3100, 1, 3100))).r;
    const n = texture3D(noise, q.div(vec3(760, 520, 760))).r;
    const crest = swell.mul(0.75).add(n.sub(0.4).mul(1.55)).add(0.2).toVar();
    // the base hangs in lobes, or from below it would be a flat lid
    const lobe = n.mul(0.42).add(swell.mul(0.25)).sub(0.22).max(0);
    const body = smoothstep(lobe, lobe.add(0.17), h).mul(crest.sub(h)).toVar();
    const f = select(fine.greaterThan(0.5), texture3D(noise, q.div(185)).g, float(0.5));
    // the opening eats into the cloud from its thin parts to its thick ones, so its rim is ragged and breaks up into puffs
    const far = length(p.xz.sub(eye.xz)).add(n.sub(0.45).mul(U.part).mul(1.1));
    const gone = select(
      U.part.greaterThan(1),
      smoothstep(U.part.mul(1.5), U.part.mul(0.55), far),
      float(0),
    );
    return max(body.sub(float(1).sub(f).mul(0.42)).sub(gone.mul(1.3)), 0).mul(
      U.deck.mul(1.6).min(1),
    );
  });
  return (eye, end, picture, jitter) =>
    Fn(() => {
      const out = picture.toVar();
      If(U.deck.greaterThan(0.004), () => {
        const v = end.sub(eye).toVar();
        const far = length(v).toVar();
        const r = v.div(max(far, 0.01)).toVar();
        const dy = select(abs(r.y).lessThan(1e-3), float(1e-3), r.y).toVar();
        const a = float(LOW).sub(eye.y).div(dy).toVar();
        const b = float(HIGH).sub(eye.y).div(dy).toVar();
        const t0 = max(min(a, b), 0).toVar();
        const t1 = min(max(a, b), far).toVar();
        If(t1.greaterThan(t0), () => {
          const dt = min(t1.sub(t0).div(COUNT), STEP).toVar();
          const t = t0.add(dt.mul(jitter)).toVar();
          const tr = float(1).toVar();
          const L = vec3(0).toVar();
          const mean = float(0).toVar();
          const s = max(dot(r, U.sunDir), 0).toVar();
          const phase = s.pow(8).mul(1.5).add(s.mul(0.3)).add(0.55).toVar();
          Loop({ start: int(0), end: int(COUNT), type: 'int' }, () => {
            const p = eye.add(r.mul(t)).toVar();
            const q = density(p, 1, eye).toVar();
            If(q.greaterThan(0.003), () => {
              const depth = density(p.add(U.sunDir.mul(26)), 0, eye)
                .mul(40)
                .add(density(p.add(U.sunDir.mul(85)), 0, eye).mul(80))
                .add(density(p.add(U.sunDir.mul(210)), 0, eye).mul(170));
              const sun = exp(depth.mul(-0.09))
                .mul(0.85)
                .add(exp(depth.mul(-0.018)).mul(0.15));
              const h = p.y
                .sub(LOW)
                .div(HIGH - LOW)
                .clamp(0, 1);
              // rose or white where the sun strikes, sky light on top, the glow of the streets underneath, cyan near the Herald
              const to = U.herald.sub(p);
              const near = float(1.6e5).div(dot(to, to).add(9e4));
              const warm = U.street.mul(U.lamps).mul(h.oneMinus().pow(2)).mul(0.34);
              const lit = U.cloudLit
                .mul(sun)
                .mul(phase)
                .mul(0.62)
                .add(mix(U.horizon, U.zenith, 0.45).mul(U.cool).mul(h.mul(0.95).add(0.14)))
                .add(warm)
                .add(vec3(0.02, 0.62, 0.78).mul(near).mul(U.heraldGlow).mul(1.3));
              const k = float(1)
                .sub(exp(q.mul(dt).mul(-0.13)))
                .toVar();
              L.addAssign(lit.mul(k).mul(tr));
              mean.addAssign(t.mul(k).mul(tr));
              tr.mulAssign(float(1).sub(k));
            });
            If(tr.lessThan(0.012), () => {
              Break();
            });
            t.addAssign(dt);
            If(t.greaterThan(t1), () => {
              Break();
            });
          });
          // far off it melts into the haze, or its underside would end in a line above the horizon
          const dist = mean.div(max(float(1).sub(tr), 1e-3)).toVar();
          const above = smoothstep(LOW - 20, HIGH, eye.y);
          const keep = smoothstep(mix(3000, 5200, above), mix(900, 2000, above), dist).toVar();
          const air = airAt(eye.add(r.mul(dist))).toVar();
          tr.assign(mix(1, tr, keep));
          L.mulAssign(keep);
          const cover = float(1).sub(tr).toVar();
          out.assign(L.mul(air.a).add(air.rgb.mul(cover)).add(picture.mul(tr)));
        });
      });
      return out;
    })();
}
