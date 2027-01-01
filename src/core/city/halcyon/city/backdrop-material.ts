import {
  CustomBlending,
  DoubleSide,
  MeshBasicNodeMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
} from 'three/webgpu';
import { heraldAir, lightOnly, U } from '../engine/air';
import type { Sky } from '../engine/sky';
import { soft } from '../engine/sky-maths';
import { type N, T } from '../engine/tsl';

const {
  attribute,
  cameraPosition,
  dot,
  exp,
  float,
  Fn,
  floor,
  fract,
  length,
  max,
  min,
  mix,
  normalize,
  normalGeometry,
  positionGeometry,
  positionWorld,
  select,
  sin,
  smoothstep,
  texture3D,
  varying,
  vec2,
  vec3,
  vec4,
} = T;

/** Farther than this nothing is drawn: the lens ends at 12 km. */
const REACH = 11000;

/**
 * What stands on the horizon is the sky itself, darkened: so each range is paler than the one before it, every foot
 * ends in exactly the haze behind it, clouds stay in front of the peaks, and a change of the hour needs no care at all.
 */
export function backdropMaterial(sky: Sky): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial({
    side: DoubleSide,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
  });
  // it has no depth, so for the lens it is a part of the sky, and leaves the sky's other pictures alone
  lightOnly(m);
  // drawn nearer along the same line of sight, where the lens still reaches: the picture is the same, parallax too
  const v = positionGeometry.sub(cameraPosition);
  m.positionNode = cameraPosition.add(v.mul(min(float(REACH).div(length(v)), 1)));
  const far = varying(attribute('aFar', 'vec3'));
  const at = varying(attribute('aAt', 'vec2'));
  const place = varying(positionGeometry);
  const normal = varying(normalGeometry);
  m.colorNode = Fn(() => {
    const d = normalize(positionWorld.sub(cameraPosition)).toVar();
    const behind = sky.seen(d).toVar();
    const y = place.y;
    const rock = far.z.lessThan(0.5);
    const grain = texture3D(sky.noise, soft(place.div(vec3(5200, 3600, 5200)))).b.sub(0.5);
    // the foot drowns in haze before the ground could show that it is not there
    const s = far.x
      .mul(smoothstep(40, 1150, y.add(grain.mul(260))))
      .mul(float(1).sub(behind.a.mul(smoothstep(1100, 2600, y)).mul(0.8)))
      .toVar();
    const shine = max(dot(normalize(normal), U.sunDir), 0);
    // a low sun rakes the slopes; by day and by moonlight they must stay darker than the sky, or they turn to ice
    const hour = mix(0.3, 1, min(U.lamps, 1)).mul(U.stars.mul(-0.9).add(1));
    const light = U.sun
      .mul(U.shaft)
      .mul(hour)
      .mul(shine)
      .mul(smoothstep(250, 1900, y))
      .mul(select(rock, grain.mul(0.5).add(1).mul(6), float(4)));
    const body = behind.rgb
      .mul(mix(vec3(1), vec3(0.36, 0.38, 0.44).mul(U.stars.mul(-0.55).add(1)).add(light), s))
      .toVar();
    // one thin row of windows to a terrace, broken into streets: more, or larger, would make a toy of it
    const cell = vec2(at.x.div(64), at.y.div(300));
    const lit = fract(sin(dot(floor(cell), vec2(12.9898, 78.233))).mul(43758.5453));
    const row = smoothstep(0.1, 0.03, fract(cell.y).sub(0.7).abs());
    const rows = vec3(1, 0.62, 0.3)
      .mul(row)
      .mul(smoothstep(0.5, 1, lit))
      .mul(U.lit)
      .mul(s)
      .mul(0.9);
    const built = far.z.greaterThan(0.5).and(far.z.lessThan(1.5));
    body.addAssign(select(built, rows, vec3(0)));
    const fall = behind.rgb.mul(1.5).mul(grain.mul(0.3).add(1));
    body.assign(select(far.z.greaterThan(2.5), mix(behind.rgb, fall, s), body));
    // seen from the rim the road runs on under the first slopes, still a little warmer than the sky: they rise out of it
    const cover = far.y.mul(smoothstep(0, 260, y)).toVar();
    const c = vec4(body.add(heraldAir(d, float(9000))).mul(cover), cover).toVar();
    const pulse = sin(U.time.mul(1.5).add(place.x.mul(0.01)))
      .mul(0.5)
      .add(0.5);
    const lamp: N = vec3(3.2, 0.42, 0.16)
      .mul(exp(dot(at, at).mul(-7)))
      .mul(pulse.mul(pulse).mul(0.85).add(0.15))
      .mul(U.lamps);
    return select(far.z.greaterThan(1.5).and(far.z.lessThan(2.5)), vec4(lamp, 0), c);
  })();
  return m;
}
