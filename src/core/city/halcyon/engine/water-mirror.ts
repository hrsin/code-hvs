import { BANKS } from '../city/river-plan';
import { U } from './air';
import { hash1, hash2 } from './solid';
import { T, type N } from './tsl';
const {
  abs,
  atan,
  dot,
  exp,
  float,
  floor,
  fract,
  length,
  max,
  mix,
  normalize,
  select,
  sign,
  smoothstep,
  sqrt,
  step,
  vec2,
  vec3,
} = T;

/** Where the mirrored fronts stand: metres from the canal's middle, and from the Herald's tower. */
const FRONTS = BANKS + 12;
const ROUND = 168;
const TOWER = { r: 63, h: 556 } as const;
/** The Herald's colour. */
export const TEAL = vec3(0.02, 0.62, 0.78);

/** Light of the lamp at `l` off the ripples: full where a wave of the right lean is likely, which at a low angle is a long streak. */
export const streak = (p: N, v: N, n: N, l: N, spread: N): N => {
  const to = l.sub(p).toVar();
  const d2 = dot(to, to);
  const h = normalize(normalize(to).sub(v)).toVar();
  const need = h.xz.div(max(h.y, 0.02)).add(n.xz.div(n.y));
  const k = spread.mul(spread).mul(2);
  const f = float(1)
    .sub(max(dot(h, v.negate()), 0))
    .pow(5)
    .mul(0.96)
    .add(0.04);
  return exp(dot(need, need).div(k).negate())
    .div(k.mul(3.1416))
    .mul(f)
    .div(max(v.y.negate(), 0.04).mul(4))
    .div(d2.add(20));
};

/** A front of houses as ripples show it: dark wall warmed from the street, lit windows run together. `at` is metres along and up. */
const front = (at: N, top: N, dark: N, px: N): N => {
  const cell = floor(at.div(vec2(4.6, 6.5)));
  const on = step(0.62, hash2(cell))
    .mul(smoothstep(6, 2, px))
    .add(smoothstep(2, 6, px).mul(0.38));
  const q = abs(fract(at.div(vec2(4.6, 6.5))).sub(0.5));
  const pane = smoothstep(0.42, 0.25, q.x).mul(smoothstep(0.42, 0.2, q.y));
  const warm = mix(vec3(1, 0.5, 0.18), vec3(1, 0.78, 0.5), hash2(cell.add(7)));
  const day = mix(U.horizon, U.zenith, 0.3)
    .mul(0.34)
    .add(U.sun.mul(0.16).mul(float(1).sub(U.lamps.min(1))));
  return dark
    .mul(day)
    .add(U.street.mul(exp(at.y.div(-22)).mul(0.24)).mul(U.lamps))
    .add(warm.mul(on.mul(pane)).mul(U.lamps).mul(0.5))
    .mul(smoothstep(top.add(2), top.sub(2), at.y));
};

/** What the mirrored ray meets of the city, over the sky it would show otherwise (`sky0`). */
export const houses = (q: N, rad: N, ray: N, along: N, sky0: N, haze: N, px: N): N => {
  const seen = sky0.toVar();
  // what stands behind the banks
  const flat = max(length(ray.xz), 1e-4).toVar();
  const toWall = sign(ray.z)
    .mul(FRONTS)
    .sub(q.y)
    .div(select(abs(ray.z).lessThan(1e-4), float(1e-4), ray.z))
    .toVar();
  const b = dot(q, ray.xz).toVar();
  const a = flat.mul(flat).toVar();
  const reach = (r: number): N => b.mul(b).sub(a.mul(rad.mul(rad).sub(r * r)));
  const toRound = b
    .negate()
    .add(sqrt(max(reach(ROUND), 0)))
    .div(a)
    .toVar();
  const onRound = q.add(ray.xz.mul(toRound)).toVar();
  const turn = atan(onRound.x, onRound.y);
  const t = mix(toRound, toWall, step(0.5, along)).toVar();
  const place = mix(
    turn.mul(ROUND),
    q.x.add(ray.x.mul(toWall)).add(sign(ray.z).mul(4000)),
    step(0.5, along),
  ).toVar();
  const up = ray.y.mul(t).toVar();
  const plot = floor(place.div(38)).toVar();
  const tall = hash1(plot.add(3)).pow(2).mul(210).add(26).toVar();
  // the avenue and the canal leave the ring open, as streets do the fronts
  const gap = mix(
    max(step(abs(onRound.x), 46), step(abs(onRound.y), 34).mul(step(onRound.x, 0))),
    step(0.86, hash1(plot.add(11))),
    step(0.5, along),
  );
  const fade = exp(t.mul(U.hazeK).mul(-1.6));
  const wall = front(vec2(place, up), tall, hash1(plot).mul(0.8).add(0.4), px);
  const hidden = smoothstep(tall.add(3), tall.sub(3), up).mul(gap.oneMinus()).toVar();
  seen.assign(mix(seen, mix(haze, wall, fade), hidden));

  // the Herald's tower: pale piers, ranks of lit windows, and the figure's light on its crown
  const near = reach(TOWER.r).toVar();
  const toTower = b
    .negate()
    .sub(sqrt(max(near, 0)))
    .div(a)
    .toVar();
  const spot = q.add(ray.xz.mul(toTower));
  const high = ray.y.mul(toTower).toVar();
  const pier = abs(fract(atan(spot.x, spot.y).mul(32 / 6.2832)).sub(0.5));
  const body = front(vec2(atan(spot.x, spot.y).mul(TOWER.r), high), float(TOWER.h), float(1.5), px)
    .mul(smoothstep(0.1, 0.3, pier).mul(0.65).add(0.35))
    .add(
      TEAL.mul(U.heraldGlow)
        .mul(smoothstep(150, TOWER.h, high))
        .mul(0.16),
    );
  seen.assign(
    mix(
      seen,
      body,
      step(0, near)
        .mul(step(b, 0))
        .mul(smoothstep(TOWER.h + 4, TOWER.h - 4, high)),
    ),
  );
  return seen;
};
