import { T, type N } from '../engine/tsl';
const { abs, float, length, max, mix, positionView, select, smoothstep, step, vec2, vec3 } = T;

/** Painted detail is smaller than a pixel from across the street, where it would only glitter: 1 close by, 0 from about 25 m. */
const close = (): N => smoothstep(26, 11, positionView.z.negate());

/** Eyes, lids, brows and lips, painted on the head by where they sit. `at` is a point of the figure at rest, facing -z, in metres. */
export function face(at: N, skin: N, hair: N, painted: N): N {
  const front = step(at.z, -0.045).mul(step(1.54, at.y)).mul(close());
  const x = abs(at.x);
  const y = at.y;
  const eye = length(vec2(x.sub(0.032).div(0.015), y.sub(1.672).div(0.0062)));
  const pupil = length(vec2(x.sub(0.0315), y.sub(1.6735).mul(0.92)));
  const lid = smoothstep(1.5, 1.15, eye).mul(step(1.672, y));
  const arch = y.sub(1.696).sub(x.sub(0.034).mul(x.sub(0.034)).mul(-7));
  const brow = smoothstep(0.0055, 0.003, abs(arch))
    .mul(smoothstep(0.012, 0.017, x))
    .mul(smoothstep(0.056, 0.047, x));
  const lips = smoothstep(1.15, 0.8, length(vec2(at.x.div(0.024), y.sub(1.604).div(0.0072))));
  const mouth = smoothstep(0.0016, 0.0006, abs(y.sub(1.604))).mul(smoothstep(0.025, 0.021, x));
  // shade in the sockets and under nose and lip, so that a face reads as one before its eyes do
  const shade = smoothstep(2.6, 0.8, length(vec2(x.sub(0.031).div(0.016), y.sub(1.677).div(0.011))))
    .mul(0.32)
    .add(smoothstep(1.4, 0.4, length(vec2(at.x.div(0.016), y.sub(1.625).div(0.006)))).mul(0.3));
  let c: N = skin.mul(shade.mul(front).oneMinus());
  c = mix(
    c,
    mix(skin.mul(vec3(0.82, 0.5, 0.48)), skin.mul(0.4).add(vec3(0.13, 0.008, 0.012)), painted),
    lips.mul(front).mul(0.8),
  );
  c = mix(c, skin.mul(0.25), mouth.mul(front));
  c = mix(c, skin.mul(0.22), lid.mul(front));
  c = mix(c, skin.mul(0.35).add(vec3(0.24, 0.235, 0.225)), smoothstep(1.12, 0.85, eye).mul(front));
  c = mix(
    c,
    vec3(0.022, 0.014, 0.01),
    smoothstep(0.008, 0.0062, pupil)
      .mul(smoothstep(1.12, 0.9, eye))
      .mul(front),
  );
  return mix(c, hair.mul(1.1), brow.mul(front).mul(0.85));
}

/** An open collar with shirt and tie, lapels, a line of buttons and pockets; for overalls a zip and a pale name patch. */
export function cloth(at: N, coat: N, own: N, work: N): N {
  const front = step(at.z, -0.02).mul(close());
  const x = abs(at.x);
  const y = at.y;
  const body = step(x, 0.13);
  const open = max(y.sub(1.27).mul(0.3), 0);
  const shirt = mix(vec3(0.5, 0.48, 0.43), vec3(0.3, 0.36, 0.42), step(0.6, own.y));
  const tie = select(
    own.z.lessThan(0.5),
    mix(vec3(0.2, 0.025, 0.02), vec3(0.03, 0.09, 0.1), step(0.25, own.z)),
    shirt,
  );
  const lapel = step(x, open.add(0.034)).mul(step(1.25, y)).mul(step(y, 1.46));
  const seam = step(abs(at.x.sub(0.006)), 0.0022).mul(step(y, 1.27));
  const dot = (h: number): N => step(length(vec2(at.x.sub(0.018), y.sub(h))), 0.0095);
  const buttons = max(dot(1.21), max(dot(1.09), dot(0.97)));
  const pocket = step(abs(y.sub(0.985)), 0.004)
    .mul(step(abs(x.sub(0.1)), 0.045))
    .mul(step(at.z, -0.02));
  let c: N = mix(coat, coat.mul(1.5).add(0.012), lapel.mul(body));
  c = mix(c, shirt, step(x, open).mul(step(y, 1.5)));
  c = mix(
    c,
    tie,
    step(x, float(0.011).add(max(float(1.42).sub(y), 0).mul(0.05)))
      .mul(step(x, open))
      .mul(step(y, 1.468)),
  );
  c = mix(c, coat.mul(0.35), max(seam, pocket));
  c = mix(c, coat.mul(0.4).add(0.05), buttons);
  const patch = step(abs(at.x.add(0.075)), 0.034).mul(step(abs(y.sub(1.3)), 0.012));
  const suit = mix(mix(coat, coat.mul(0.4), step(abs(at.x), 0.004)), vec3(0.42, 0.4, 0.34), patch);
  const belt = step(abs(y.sub(1.03)), 0.022);
  return mix(coat, mix(c, mix(suit, coat.mul(0.45), belt), work), front.mul(body));
}
