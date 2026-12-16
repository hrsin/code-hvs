import * as THREE from 'three';
import { PROJECTS } from './content';

// ScenePalette: the showcase's colours worked out from the scene it sits in (its sky, fog, key light and the
// stage's materials), so the glass, the beam and the ink look lit by that world. All maths in OKLCH on linear
// light; converted once to sRGB (canvas faces, CSS) or kept linear (shader uniforms).

export type Mode = 'auto' | 'night' | 'dusk' | 'day';
type RGB = [number, number, number]; // 0..1
type LCH = [number, number, number];

/** What the scene looks like at the ring (linear colours). */
export interface SceneSample {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  fog: THREE.Color | null;
  key: THREE.Color; // the brightest directional light: colour × intensity
  fill: THREE.Color; // ambient / hemisphere
  building: THREE.Color; // the stage's main materials, luminance-weighted
  ambientLum: number; // mean relative luminance round the ring
}

export interface ScenePalette {
  mode: Exclude<Mode, 'auto'>;
  glassTop: string;
  glassBot: string;
  ink: RGB;
  cool: RGB;
  /** multiplier on the faces' small-label alphas so they pass 4.5 : 1 */
  labelAlpha: number;
  /** beam / rim colours, linear */
  halo: THREE.Color;
  core: THREE.Color;
  violet: THREE.Color; // black when the key light is warm
  beamStrength: number;
  accents: Map<string, string>;
  /** the same sign colours as light: for the faces' screens, which are dark by day too */
  glows: Map<string, string>;
  page: string; // the project page's background
  hud: { text: string; muted: string; button: string; line: string };
}

/** Pin any role (or the mode) here; the rest is derived. */
export const paletteOverrides: { mode: Mode } & Partial<Omit<ScenePalette, 'mode'>> = {
  mode: 'auto',
};

// ---------------------------------------------------------------- OKLCH on linear light

function linToLch([r, g, b]: RGB): LCH {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
}
function lchToLinRaw([L, C, h]: LCH): RGB {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}
/** OKLCH → linear sRGB, chroma reduced until it fits the gamut */
function lchToLin(L: number, C: number, h: number): RGB {
  let c = C;
  for (let i = 0; i < 30; i++) {
    const v = lchToLinRaw([L, c, h]);
    if (v.every((x) => x >= -1e-4 && x <= 1.0001)) break;
    c *= 0.9;
  }
  return lchToLinRaw([L, c, h]).map((x) => Math.min(1, Math.max(0, x))) as RGB;
}
const toS = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const srgb8 = (v: RGB): RGB => v.map((c) => Math.round(toS(c) * 255)) as RGB;
const hex = (v: RGB) =>
  '#' +
  srgb8(v)
    .map((c) => c.toString(16).padStart(2, '0'))
    .join('');
const lum = ([r, g, b]: RGB) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const contrast = (a: RGB, b: RGB) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/** fg at alpha a over bg, in sRGB space like the canvas composites */
function over(fg: RGB, a: number, bg: RGB): RGB {
  const f = fg.map(toS);
  const g = bg.map(toS);
  return f.map((c, i) => {
    const s = c * a + g[i] * (1 - a);
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as RGB;
}
const col = (c: THREE.Color): RGB => [c.r, c.g, c.b];
const fromHex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as RGB;
};

// ---------------------------------------------------------------- derive

/** `neon`: the scene's own sign colours; given, each project's accent is one of them (in order) */
export function derivePalette(
  sample: SceneSample,
  overrides = paletteOverrides,
  neon?: THREE.Color[],
): ScenePalette {
  const mode: ScenePalette['mode'] =
    overrides.mode !== 'auto'
      ? overrides.mode
      : sample.ambientLum < 0.18
        ? 'night'
        : sample.ambientLum <= 0.45
          ? 'dusk'
          : 'day';

  // glass: fog and the stage's materials 70 / 30, hue kept, chroma ≤ 0.04
  const fog = col(sample.fog ?? sample.skyHorizon);
  const b = col(sample.building);
  const base = linToLch(fog.map((v, i) => v * 0.7 + b[i] * 0.3) as RGB);
  const gh = base[2];
  const gc = Math.min(0.04, base[1]);
  const [lt, lb] = mode === 'night' ? [0.16, 0.11] : mode === 'dusk' ? [0.22, 0.15] : [0.94, 0.88];
  const glassTop = lchToLin(lt, gc, gh);
  const glassBot = lchToLin(lb, gc, gh);

  // the beam and the rim: the key light's hue
  const key = linToLch(col(sample.key));
  const kh = key[2];
  const warm = kh >= 30 && kh <= 90;
  const day = mode === 'day';
  const halo = lchToLin(0.62, day ? 0.08 : 0.14, kh);
  const core = lchToLin(0.97, Math.min(0.02, key[1]), kh);
  const violet = warm ? ([0, 0, 0] as RGB) : lchToLin(0.62, day ? 0.08 : 0.14, kh + 25);

  // ink: the glass's opposite, checked against the glass under it
  const ink = day ? lchToLin(0.18, 0.02, gh) : lchToLin(0.95, 0.02, gh);
  const cool = day ? lchToLin(0.32, 0.05, gh) : lchToLin(0.82, 0.06, gh);
  // the smallest label alpha on a face is 0.45 (captions): raise it until it passes 4.5 : 1 on either glass stop
  let labelAlpha = 1;
  const passes = (k: number) =>
    [glassTop, glassBot].every((g) => contrast(over(cool, Math.min(1, 0.45 * k), g), g) >= 4.5);
  while (!passes(labelAlpha) && labelAlpha < 1 / 0.45) labelAlpha += 0.05;
  let mutedA = 0.4;
  while ([glassTop, glassBot].some((g) => contrast(over(ink, mutedA, g), g) < 4.5) && mutedA < 1)
    mutedA += 0.02;

  // project accents: hue kept, L / C set for the mode, ≥ 3 : 1 on the glass for graphics
  const [aL, aC] = mode === 'night' ? [0.78, 0.13] : mode === 'dusk' ? [0.72, 0.14] : [0.55, 0.15];
  const accents = new Map<string, string>();
  const glows = new Map<string, string>();
  for (const [i, p] of PROJECTS.entries()) {
    glows.set(p.accent, neon?.length ? '#' + neon[i % neon.length].getHexString() : p.accent);
    if (neon?.length && !day) {
      accents.set(p.accent, '#' + neon[i % neon.length].getHexString());
      continue;
    }
    // by day the same sign colour, deep enough to read on pale glass
    const h = linToLch(neon?.length ? col(neon[i % neon.length]) : fromHex(p.accent))[2];
    let L = aL;
    let a = lchToLin(L, aC, h);
    while (contrast(a, glassTop) < 3 && L > 0.2 && L < 0.98)
      a = lchToLin((L += day ? -0.03 : 0.03), aC, h);
    accents.set(p.accent, hex(a));
  }

  const pageLch = linToLch(glassBot);
  const page = day ? lchToLin(0.97, gc, gh) : lchToLin(pageLch[0] * 0.7, pageLch[1], gh);
  const s8 = srgb8(ink).join(' ');
  const g8 = srgb8(glassTop).join(' ');

  const p: ScenePalette = {
    mode,
    glassTop: hex(glassTop),
    glassBot: hex(glassBot),
    ink: srgb8(ink),
    cool: srgb8(cool),
    labelAlpha,
    halo: new THREE.Color().setRGB(...halo, THREE.LinearSRGBColorSpace),
    core: new THREE.Color().setRGB(...core, THREE.LinearSRGBColorSpace),
    violet: new THREE.Color().setRGB(...violet, THREE.LinearSRGBColorSpace),
    beamStrength: day ? 0.55 : 1,
    accents,
    glows,
    page: hex(page),
    hud: {
      text: `rgb(${s8})`,
      muted: `rgb(${s8} / ${mutedA.toFixed(2)})`,
      button: `rgb(${g8} / 0.6)`,
      line: `rgb(${s8} / 0.16)`,
    },
  };
  const { mode: _m, ...pins } = overrides;
  void _m;
  return { ...p, ...pins };
}

/**
 * Samples the scene at the ring's centre: a 16 px cube probe for the sky, the horizon and the ambient light; the
 * fog; the brightest directional light; the hemisphere light; and the stage's own material colours.
 */
export function sampleScene(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  at: THREE.Vector3,
  stage: THREE.Object3D,
  fog: THREE.Color | null,
  hide: THREE.Object3D[] = [],
): SceneSample {
  const rt = new THREE.WebGLCubeRenderTarget(16, { type: THREE.UnsignedByteType });
  const cam = new THREE.CubeCamera(0.3, 4000, rt);
  cam.position.copy(at);
  const was = hide.map((o) => o.visible);
  hide.forEach((o) => (o.visible = false));
  cam.update(renderer, scene);
  hide.forEach((o, i) => (o.visible = was[i]));
  const px = new Uint8Array(16 * 16 * 4);
  const sum = (c: THREE.Color, rows: [number, number] | null) => {
    let n = 0;
    for (let y = 0; y < 16; y++) {
      if (rows && (y < rows[0] || y >= rows[1])) continue;
      for (let x = 0; x < 16; x++) {
        const i = (y * 16 + x) * 4;
        c.r += px[i] / 255;
        c.g += px[i + 1] / 255;
        c.b += px[i + 2] / 255;
        n++;
      }
    }
    return n;
  };
  const skyTop = new THREE.Color(0, 0, 0);
  const horizon = new THREE.Color(0, 0, 0);
  const all = new THREE.Color(0, 0, 0);
  let nTop = 0;
  let nH = 0;
  let nAll = 0;
  for (let f = 0; f < 6; f++) {
    renderer.readRenderTargetPixels(rt, 0, 0, 16, 16, px, f);
    if (f === 2) nTop += sum(skyTop, null); // +Y
    if (f !== 2 && f !== 3) nH += sum(horizon, [6, 10]); // a band round the horizon on the four sides
    nAll += sum(all, null);
  }
  rt.dispose();
  skyTop.multiplyScalar(1 / Math.max(1, nTop));
  horizon.multiplyScalar(1 / Math.max(1, nH));
  all.multiplyScalar(1 / Math.max(1, nAll));

  let key = new THREE.Color(0, 0, 0);
  const fill = new THREE.Color(0, 0, 0);
  scene.traverse((o) => {
    const l = o as THREE.Light;
    if ((l as THREE.DirectionalLight).isDirectionalLight) {
      const c = l.color.clone().multiplyScalar(l.intensity);
      if (lum(col(c)) > lum(col(key))) key = c;
    } else if ((l as THREE.HemisphereLight).isHemisphereLight) {
      fill.add(
        l.color
          .clone()
          .lerp((l as THREE.HemisphereLight).groundColor, 0.5)
          .multiplyScalar(l.intensity),
      );
    } else if ((l as THREE.AmbientLight).isAmbientLight)
      fill.add(l.color.clone().multiplyScalar(l.intensity));
  });
  // the stage's materials, weighted by their luminance, lit by key + fill
  const building = new THREE.Color(0, 0, 0);
  let wsum = 0;
  stage.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m || Array.isArray(m) || !m.color) return;
    const w = lum(col(m.color)) + 1e-3;
    building.add(m.color.clone().multiplyScalar(w));
    wsum += w;
  });
  building.multiplyScalar(1 / Math.max(wsum, 1e-3)).multiply(key.clone().add(fill));
  return { skyTop, skyHorizon: horizon, fog, key, fill, building, ambientLum: lum(col(all)) };
}
