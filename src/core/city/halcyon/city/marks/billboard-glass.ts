import {
  CanvasTexture,
  DoubleSide,
  LinearMipmapLinearFilter,
  MeshBasicNodeMaterial,
  NormalBlending,
  SRGBColorSpace,
} from 'three/webgpu';
import { type N, T } from '../../engine/tsl';
import { ART, css, H, hueOf, PANE, W } from './billboard-plan';
import { airAt, U } from '../../engine/air';
import { diagram } from './diagrams';
import type { Role } from '../../sections';
import { wrap } from './panels';
import { lines } from './billboard-words';

const {
  vec4,
  vec3,
  Fn,
  uv,
  vec2,
  fwidth,
  mix,
  sin,
  smoothstep,
  fract,
  exp,
  min,
  normalize,
  positionWorld,
  cameraPosition,
  normalWorld,
  abs,
  dot,
  reflect,
  max,
  texture,
  float,
  step,
  floor,
} = T;

const measure = (x: CanvasRenderingContext2D, text: string): number => {
  x.font = '100px "IBM Plex Mono"';
  return x.measureText(text).width;
};

/** Every pane's words side by side on one sheet, white and coloured on black. */
export function panelWords(
  bin: { dispose(): void }[],
  roles: readonly Role[],
  org: string,
): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = W * roles.length;
  c.height = H;
  const x = c.getContext('2d')!;
  x.fillStyle = '#000';
  x.fillRect(0, 0, c.width, H);
  x.textBaseline = 'alphabetic';
  const L = 76;
  const w = W - L * 2;
  const foot = H * (1 - ART - 0.03);
  const draw = (r: Role, i: number, size: number, ink: boolean): number => {
    const put = (s: string, X: number, Y: number, wide: number, step1: number): number =>
      ink ? wrap(x, s, X, Y, wide, step1) : Y + lines(x, s, wide) * step1;
    const tone = css(hueOf(i));
    x.fillStyle = tone;
    if (ink) {
      // when it was is the first thing to read: as large as the pane is wide
      const px = Math.min(104, (100 * w) / measure(x, r.period));
      x.font = `${px}px "IBM Plex Mono"`;
      x.fillText(r.period, L, 138);
      x.fillRect(L, 172, w, 6);
    }
    x.fillStyle = '#fff';
    x.font = '90px Federo';
    let y = put(r.title, L, 284, w, 94);
    x.fillStyle = tone;
    x.font = '46px "IBM Plex Mono"';
    if (ink) x.fillText(org, L, y - 20);
    y += 36 + size * 0.5;
    x.font = `600 ${size}px "IBM Plex Sans"`;
    const d = size * 0.21;
    const step1 = size * 1.2;
    for (const p of r.points) {
      if (ink) {
        x.fillStyle = tone;
        const Y = y - size * 0.35;
        x.beginPath();
        x.moveTo(L + d, Y - d);
        x.lineTo(L + d * 2, Y);
        x.lineTo(L + d, Y + d);
        x.lineTo(L, Y);
        x.fill();
        x.fillStyle = '#f6f7f8';
      }
      y = put(p, L + 50, y, w - 50, step1) + size * 0.42;
    }
    return y - step1;
  };
  roles.forEach((r, i) => {
    // one pane is read at a time, so each has its paragraphs as large as they fit
    let size = 82;
    while (size > 46 && draw(r, i, size, false) > foot) size -= 1;
    x.save();
    x.translate(W * i, 0);
    draw(r, i, size, true);
    x.restore();
  });
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 16;
  t.minFilter = LinearMipmapLinearFilter;
  bin.push(t);
  return t;
}

/** The faults of a screen this size: now and then a few rows slip sideways and the colours come apart for a moment. Glass and words must agree about them. */
export function faultLine(calm: N, i: number, t: N): { slip: N; split: N } {
  const q = uv();
  const live = calm.oneMinus();
  const beat = floor(t.mul(14));
  const row = floor(q.y.mul(34));
  const rnd = (v: N): N => fract(sin(v).mul(43758.5453));
  const storm = step(
    0.93,
    rnd(
      floor(t.mul(0.55))
        .mul(12.9898)
        .add(i * 7.1),
    ),
  )
    .mul(step(fract(t.mul(0.55)), 0.24))
    .mul(live)
    .mul(max(step(0.735, q.y), step(q.y, ART)))
    .toVar();
  /* never through the paragraphs: they are there to be read */ return {
    slip: rnd(row.mul(78.233).add(beat.mul(3.1)))
      .sub(0.5)
      .mul(step(0.62, rnd(row.mul(9.7).add(beat))))
      .mul(storm)
      .mul(0.06)
      .toVar(),
    split: storm.mul(0.007),
  };
}

/** Words in white and the pane's colour, and the moving picture beneath them, as light; `a` is how much of the glass they cover. `fine` reads the sheet at four points to a pixel. */
export function inkNode(
  calm: N,
  words: CanvasTexture,
  i: number,
  n: number,
  t: N,
  fine: boolean,
): { light: N; a: N } {
  const q = uv();
  const { slip, split } = faultLine(calm, i, t);
  const hue = vec3(...hueOf(i));
  const at = (dx: N, o: N): N => {
    const u = vec2(q.x.add(slip).add(dx).clamp(0.002, 0.998).add(i).div(n), q.y);
    return texture(words, fine ? u.add(o) : u);
  };
  const sx = fine ? vec2(T.dFdx!(q.x).div(n), T.dFdx!(q.y)) : vec2(0);
  const sy = fine ? vec2(T.dFdy!(q.x).div(n), T.dFdy!(q.y)) : vec2(0);
  // read a little sharper than the card would choose by itself, and make up for it with more samples
  const read = (dx: N): N =>
    (fine
      ? (
          [
            [-0.125, -0.375],
            [0.375, -0.125],
            [0.125, 0.375],
            [-0.375, 0.125],
          ] as const
        )
          .map(([x, y]) => at(dx, sx.mul(x).add(sy.mul(y))).bias(float(-1.2)).rgb as N)
          .reduce((s, v) => s.add(v))
          .mul(0.25)
      : at(dx, vec2(0)).rgb
    ).toVar();
  const g = read(float(0));
  const text = fine
    ? vec3(
        mix(g.r, read(split).r, step(1e-4, split)),
        g.g,
        mix(g.b, read(split.negate()).b, step(1e-4, split)),
      )
    : vec3(read(split).r, g.g, read(split.negate()).b);
  const art = diagram(i, vec2(q.x, q.y.div(ART)), t)
    .mul(smoothstep(ART, ART - 0.02, q.y))
    .toVar();
  return {
    light: text.mul(1.25).add(hue.mul(art).mul(1.05)),
    a: max(max(g.r, max(g.g, g.b)), art.mul(0.6)),
  };
}

/** One pane: dark glass you can see through, with light running over it. From afar it carries its words as well. */
export function glassPane(
  calm: N,
  near: N,
  /** How much the pane is being read: the ones to the side are dimmer. */
  lit: N,
  words: CanvasTexture,
  i: number,
  n: number,
): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial({
    transparent: true,
    side: DoubleSide,
    blending: NormalBlending,
  });
  m.fog = false;
  m.premultipliedAlpha = true;
  m.mrtNode = T.mrt!({ normal: vec4(0), velocity: vec4(T.velocity.xy, 0, 1), albedo: vec4(0) });
  const hue = vec3(...hueOf(i));
  const live = calm.oneMinus();
  const out = Fn(() => {
    const q = uv().toVar();
    const size = vec2(PANE.w, PANE.h);
    const p = q.mul(size).toVar();
    const t = U.time.add(i * 3.7).toVar();
    const own = near.oneMinus();
    const ink = inkNode(calm, words, i, n, t, false);
    const line = q.y.mul(PANE.h / 0.34);
    const w = fwidth(line);
    const scan = mix(sin(line.mul(6.2832)).mul(0.16).add(0.9), 0.9, smoothstep(0.25, 0.6, w));
    // light runs round the whole ribbon, pane after pane
    const along = q.x.add(i).div(n);
    const run = fract(t.sub(i * 3.7).mul(0.085))
      .mul(1.5)
      .sub(0.25);
    const sweep = exp(along.sub(run).add(q.y.mul(0.05)).div(0.03).pow(2).negate()).mul(live);
    const rise = exp(fract(q.y.sub(t.mul(0.06))).mul(-9)).mul(live);
    const edge = min(min(q.x, q.x.oneMinus()).mul(size.x), min(q.y, q.y.oneMinus()).mul(size.y));
    const v = normalize(positionWorld.sub(cameraPosition));
    const nn = normalize(normalWorld).toVar();
    const face = abs(dot(v, nn));
    const fres = face.oneMinus().pow(3).mul(0.8).add(0.05);
    const r = reflect(v, nn);
    const sky = mix(U.horizon, U.zenith, smoothstep(-0.05, 0.6, r.y))
      .mul(1.15)
      .add(U.sun.mul(max(dot(r, U.sunDir), 0).pow(220)).mul(9));
    const day = U.lamps.clamp(0, 1).oneMinus();
    const power = mix(1.5, 2.1, day);
    const light = ink.light
      .mul(own)
      .mul(lit)
      .mul(scan)
      .mul(power)
      .add(
        hue.mul(exp(edge.mul(-1.5)).mul(0.4).add(sweep.mul(0.16)).add(rise.mul(0.03)).add(0.003)),
      )
      .add(sky.mul(fres).mul(0.6))
      .toVar();
    // the glass is darker behind the words, so that no lit window shines through a letter
    const grid = smoothstep(
      0.03,
      0,
      min(abs(fract(p.x.div(4.6)).sub(0.5)), abs(fract(p.y.div(5.375)).sub(0.5))),
    ).mul(0.05);
    const glass = mix(mix(0.5, 0.85, smoothstep(ART - 0.01, ART + 0.08, q.y)), 0.87, day);
    const solid = max(glass, ink.a.mul(own)).toVar();
    const air = airAt(positionWorld).toVar();
    const base = vec3(0.004, 0.007, 0.012).mul(solid).add(hue.mul(grid).mul(0.25));
    return vec4(base.add(light).mul(air.a).add(air.rgb.mul(solid)).div(solid), solid);
  })().toVar();
  m.colorNode = out.rgb;
  m.opacityNode = out.a;
  return m;
}
