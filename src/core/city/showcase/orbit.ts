import * as THREE from 'three';
import { GLSL_COMMON, GLSL_OUTPUT, shared } from '../engine/shared';
import type { FrameCtx, Part } from '../engine/types';
import { PROJECTS } from './content';
import { Carousel, slot } from './lib/carousel';
import { drawFace } from './lib/faces';
import {
  CARD_H,
  CARD_W,
  CUT,
  HH,
  HW,
  MESH_COLS,
  MESH_MARGIN,
  MESH_ROWS,
  VISIBLE,
} from './lib/geometry';
import { easeInQuad, intro, prog, STILL_T } from './lib/motion';
import { facePalette } from './applyPalette';
import type { ScenePalette } from './palette';

// The Orbit Showcase: the "Selected work" panels standing on the car's stage behind the car, on a concave arc that
// faces the projects camera, like the screens behind a product on a launch stage. They're part of the city: solid
// (the car stands in front of them), fogged like everything else, their faces drawn in the city's own panel style,
// glowing like its signs. A fibrous beam of light rises from the front panel's top edge into the sky; light runs
// round its outline and sparks climb the beam. Drawn by the scene's renderer, loop and post (bloom does the glow).
//
// Units: the panel shaders work in card px (400 × 520 for a panel); ORBIT.cardHeight metres = 520 px.

export const ORBIT = {
  /** metres: a panel's height (its width follows 400 : 520) */
  cardHeight: 3.4,
  /** metres from the car to the panels (the turntable is 2.75 m) */
  radius: 6.4,
  /** metres: the panels' bottom edge above the plaza (they stand on low feet on the stage) */
  lift: 0.42,
  /** metres of beam above the front panel */
  sky: 40,
};
/** card px per metre */
const K = CARD_H / ORBIT.cardHeight;
const CENTRE_Y = ORBIT.lift + ORBIT.cardHeight / 2;
/** how far apart the panels sit on the arc: a panel's angular width plus the reference's spacing (474 / 400) */
const CARD_ANGLE = CARD_W / K / ORBIT.radius;
export const STEP = CARD_ANGLE * 1.2;
const SKY_PX = ORBIT.sky * K;
/** the face canvases: ample for the size a panel is seen at, never past the reference's 960 × 1248 */
const FACE_SCALE = Math.min(2.4, Math.max(1.4, (devicePixelRatio || 1) * 1.2));

export interface OrbitApi {
  readonly carousel: Carousel;
  readonly still: boolean;
  /** 0..1: how much the projects view is on screen (the showcase plays only near 1) */
  readonly presence: number;
  /** the panel the given screen point is over (index), and whether it's the one in front */
  hit(x: number, y: number): { index: number; front: boolean } | null;
  /** the front panel's rectangle on screen (css px), for the proxy button and the page's opening */
  frontRect(): DOMRect | null;
  /** screen px between the front panel and its neighbour: a drag of that length moves one panel */
  pxPerCard(): number;
  /** a project page covers the view: autoplay holds, and once it has opened the showcase stops drawing */
  setCovered(on: boolean): void;
  hold(reason: string, on: boolean): void;
  /** elements the showcase writes every frame (no React re-render) */
  bind(els: { progress?: HTMLElement | null; proxy?: HTMLElement | null }): void;
  /** called when the panel in front changes, and when presence crosses on / off */
  listen(fn: () => void): () => void;
  palette: ScenePalette | null;
  /** the other time of day's, for what shows under the day/night brush */
  otherPalette: ScenePalette | null;
}

export interface Orbit extends Part {
  api: OrbitApi;
  setPalette(p: ScenePalette, other: ScenePalette): void;
  /** the day/night brush is out: keep the faces' other colours drawn too */
  brushed: boolean;
  /** turn the ring over to the other palette, and back, between two draws of one frame */
  flip(on: boolean): void;
  /** the plaza's reflections: one capture by night, one by day (the palette's mode picks) */
  setEnvironment(cube: THREE.CubeTexture, night?: boolean): void;
  /** resize: the sparks' point size depends on the drawing buffer */
  setSize(w: number, h: number, pixelRatio: number): void;
}

// ---------------------------------------------------------------- shaders

/** a panel: a segment of the arc, card px → world; px x runs to the viewer's right (θ up) */
const CARD_VERT = /* glsl */ `
attribute vec2 aP; // card px, y down, centred
uniform float uTheta, uFront, uStep, uR, uK, uY;
uniform vec3 uCentre;
varying vec2 vL;
varying float vW, vD, vE;
varying vec3 vWorld, vN;
void main(){
  float th = uTheta + (aP.x / uK) / uR;
  float s = (th - uFront) / uStep;          // places from the front, + to the viewer's right
  float w = smoothstep(.35, 1., abs(s));
  float w2 = w * w;
  float r = uR * (1. - .03 * w2);           // the far panels lean in toward the stage a little
  float y = uY - (aP.y / uK) * (1. + .12 * w2);
  vec3 wp = uCentre + vec3(cos(th) * r, y, sin(th) * r);
  vL = aP; vW = w2; vD = sign(s); vE = w;
  vWorld = wp; vN = -vec3(cos(th), 0., sin(th)); // faces the stage (and the camera beyond it)
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`;

const CARD_FRAG = /* glsl */ `
${GLSL_COMMON}
uniform sampler2D uTex;
uniform samplerCube uEnv;
uniform vec2 uH;
uniform float uCut, uA, uEnvK, uCore, uGlow; // uCore 1: the solid pass (writes depth); 0: the soft edge
varying vec2 vL;
varying float vW, vD, vE;
varying vec3 vWorld, vN;
float sdf(vec2 p){ vec2 q = abs(p) - uH; return max(length(max(q, 0.)) + min(max(q.x, q.y), 0.), (abs(p.x - p.y) - uH.x - uH.y + uCut) * .7071); }
void main(){
  float d = sdf(vL);
  float aa = fwidth(d) * .9 + vW * 40.;
  float a = (1. - smoothstep(-aa * .35, aa, d)) * uA;
  if (uCore > .5 ? a < .985 : (a >= .985 || a <= .002)) discard;
  vec3 V = normalize(cameraPosition - vWorld);
  float facing = dot(V, vN);
  vec3 c;
  if (facing < 0.) {
    c = vec3(.012, .012, .016); // the back of a panel: dark metal
  } else {
    vec2 uv = vL / (uH * 2.) + .5;
    // the bend's smear and colour split, gentler than the reference: the panels are screens in the city
    float sm = vW * .16, ca = vW * .012, vy = vW * .012;
    c = vec3(0.);
    for (int i = 0; i < 24; i++){
      float f = float(i) / 23.;
      vec2 q = uv - vec2(vD * sm * f * f, 0.) + vec2(0., vy * (f - .5));
      q = clamp(q, vec2(.002), vec2(.998));
      c.r += texture2D(uTex, q + vec2(vD * ca, 0.)).r;
      c.g += texture2D(uTex, q).g;
      c.b += texture2D(uTex, q - vec2(vD * ca, 0.)).b;
    }
    c /= 24.;
    // a sign's glow: a faint flicker and a slow scan band; the side panels dimmer than the one in front
    float band = .92 + .08 * smoothstep(.0, .06, abs(fract(vL.y / 520. * .5 - uTime * .07) - .5));
    float flick = .97 + .03 * noise2(vec2(uTime * 9., vL.y * .01));
    c *= uGlow * band * flick * mix(1., .55, vE);
    // glass over the screen: the plaza reflected, stronger at grazing angles
    float fr = .2 + .8 * pow(1. - clamp(facing, 0., 1.), 4.);
    c += textureLod(uEnv, reflect(-V, vN), 4.).rgb * uEnvK * fr;
  }
  c = applyFog(c, vWorld);
  gl_FragColor = vec4(c, a);
  ${GLSL_OUTPUT}
  gl_FragColor.rgb *= a;
}`;

/** the light round the lit panel: the reference's EDGE_FRAGMENT in card px (from the top only), HDR for the bloom */
const EDGE_FRAG = /* glsl */ `
${GLSL_COMMON}
uniform float uT, uIgn, uLit, uA, uGain;
uniform vec3 uHalo, uCore, uViolet;
varying vec2 vL;
varying float vW, vD, vE;
varying vec3 vWorld, vN;
const float HW = ${HW.toFixed(1)}, HH = ${HH.toFixed(1)}, CUT = ${CUT.toFixed(1)};
float sdCut(vec2 p, vec2 b, float c){ vec2 q = abs(p) - b; return max(length(max(q, 0.)) + min(max(q.x, q.y), 0.), (abs(p.x - p.y) - b.x - b.y + c) * .7071); }
float fogAmt(vec3 wp){
  vec3 d = wp - cameraPosition; float dist = length(d);
  float hf = exp(-max(wp.y, 0.) * 0.0045);
  return clamp(1. - exp(-pow(dist * uFogDensity, 1.6) * (0.55 + 1.1 * hf)), 0., 1.);
}
void main(){
  if (dot(cameraPosition - vWorld, vN) < 0.) discard;
  vec2 p = vL;
  float dx = p.x, y = p.y, top = -HH;
  float sd = sdCut(p, vec2(HW, HH), CUT);
  float aTop = abs(dx) + max(0., y - top);
  float ign = smoothstep(uIgn * 820. + 20., uIgn * 820. - 60., aTop);
  float F = exp(-max(0., aTop - 70.) / 250.) * ign;
  F *= .72 + .28 * sin(aTop * .032 - uT * 5.) + .12 * noise2(vec2(aTop * .05 - uT * 3., 0.));
  float rim = exp(-abs(sd) / 1.4) * 1.6 + exp(-abs(sd) / 5.) * .55;
  float outer = exp(-max(sd, 0.) / 16.) * .38 * step(0., sd);
  float I = (rim + outer) * F;
  vec3 light = mix(uHalo * 1.1, uCore, smoothstep(.55, 2.2, I)) * I + uViolet * I * .08;
  float inside = smoothstep(1., -1.5, sd);
  float leak = exp(-(y - top) / 120.) * exp(-pow(dx / 230., 2.)) * .85 * ign * inside;
  light += (uHalo * leak * .32 * uLit + uViolet * leak * .05) * .7;
  light *= uGain * uA * (1. - fogAmt(vWorld));
  if (max(light.r, max(light.g, light.b)) < .002) discard;
  gl_FragColor = vec4(light, 1.);
}`;

/** a cylindrical billboard (turns round the vertical only) rising from the lit panel's top centre */
const BEAM_VERT = /* glsl */ `
attribute vec2 aP; // x: px across the beam; y: card px, y down (the panel's top edge at -HH)
uniform vec3 uAnchor; // world point at card y = 0 (the panel's centre), on the beam's axis
uniform float uK;
varying vec2 vP;
varying vec3 vWorld;
void main(){
  vec3 toCam = cameraPosition - uAnchor; toCam.y = 0.;
  vec3 right = normalize(cross(vec3(0., 1., 0.), normalize(toCam + vec3(1e-4, 0., 0.))));
  vec3 wp = uAnchor + right * (aP.x / uK) - vec3(0., aP.y / uK, 0.);
  vP = aP; vWorld = wp;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`;

const BEAM_FRAG = /* glsl */ `
${GLSL_COMMON}
uniform float uT, uFlow, uReach, uBeam, uGain, uGlow;
uniform vec3 uHalo, uCore, uViolet;
varying vec2 vP;
varying vec3 vWorld;
const float TOP = ${(-HH).toFixed(1)}, SKY = ${SKY_PX.toFixed(1)};
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm2(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return s; }
// the reference's fibrous column, its fibres flowing up (y runs down)
float column(float dx, float w, float y, float speed){
  float u = dx / w;
  float core = exp(-u * u * 1.6);
  float hot = exp(-u * u * 14.) * 1.4;
  float t = uT * uFlow;
  float fib = fbm2(vec2(u * 7.5, y * .010 + t * speed));
  float fib2 = vn(vec2(u * 26., y * .03 + t * speed * 1.6));
  float strands = mix(1., .45 + .9 * fib * fib + .35 * fib2, uFlow > 0. ? 1. : .6);
  return core * strands * 1.35 + hot;
}
float fogAmt(vec3 wp){
  vec3 d = wp - cameraPosition; float dist = length(d);
  float hf = exp(-max(wp.y, 0.) * 0.0045);
  return clamp(1. - exp(-pow(dist * uFogDensity, 1.6) * (0.55 + 1.1 * hf)), 0., 1.);
}
void main(){
  float dx = vP.x, y = vP.y;
  float d = TOP - y; // px above the panel's top edge
  float I = 0.;
  // the beam: a bell where it leaves the panel, thinning into a column, reaching uReach px up, gone by the sky
  float reach = smoothstep(uReach + 4., uReach - 60., d) * smoothstep(SKY, SKY * .55, d);
  if (d > -6.){
    float w = 4.5 + 150. * pow(max(0., 1. - d / 190.), 2.6) + 1.5 * sin(y * .02 + uT * 2.);
    I += column(dx, w, y, 2.6) * reach * (1. + .6 * exp(-max(d, 0.) / 50.));
  }
  // the soft glow round it (the bloom adds most of it)
  {
    float yt = min(y, TOP); float dt = TOP - yt;
    float wt = 4.5 + 150. * pow(max(0., 1. - dt / 190.), 2.6);
    float vy = max(0., y - TOP);
    float gT = exp(-pow(dx / (wt * 1.05 + 22.), 2.) - pow(vy / 55., 2.)) * .34;
    float hT = exp(-length(vec2(dx, vy * 1.4)) / (wt * .9 + 80.)) * .05;
    I += (gT + hT) * smoothstep(uReach + 60., uReach - 60., dt) * smoothstep(SKY, SKY * .55, dt) * uGlow;
  }
  I *= uBeam;
  vec3 light = mix(uHalo * 1.1, uCore, smoothstep(.55, 2.2, I)) * I + uViolet * I * .08;
  light *= uGain * (1. - fogAmt(vWorld));
  if (max(light.r, max(light.g, light.b)) < .002) discard;
  gl_FragColor = vec4(light, 1.);
}`;

/** sparks climbing the beam (Beamfall's parameters, all on the one beam now) */
const SPARK_VERT = /* glsl */ `
attribute vec4 aS; // -, start offset, speed, place across
attribute vec2 aT; // size, twinkle phase
uniform vec3 uAnchor;
uniform float uK, uT, uReach, uStrength, uScale;
varying float vA;
const float TOP = ${(-HH).toFixed(1)}, RUN = 900.;
void main(){
  float run = min(RUN, uReach);
  float k = fract(aS.y + uT * aS.z);
  float d = run * k; // px above the panel's top, rising
  float y = TOP - d;
  float w = 5. + 150. * pow(max(0., 1. - d / 190.), 2.6);
  vec3 toCam = cameraPosition - uAnchor; toCam.y = 0.;
  vec3 right = normalize(cross(vec3(0., 1., 0.), normalize(toCam + vec3(1e-4, 0., 0.))));
  vec3 wp = uAnchor + right * (aS.w * w * 1.6 / uK) - vec3(0., y / uK, 0.) + normalize(toCam) * .06;
  vA = (run > 5. ? 1. : 0.) * uStrength * (.35 + .65 * abs(sin(uT * 3. + aT.y))) * sin(3.14159 * k) * clamp((run - d) / 240., 0., 1.);
  vec4 mv = viewMatrix * vec4(wp, 1.);
  gl_PointSize = max(1., aT.x * 10. / uK * uScale / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;

const SPARK_FRAG = /* glsl */ `
uniform vec3 uHalo, uCore;
varying float vA;
void main(){
  float r = length(gl_PointCoord - .5) * 2.;
  if (r > 1. || vA < .003) discard;
  float g = 1. - r;
  gl_FragColor = vec4(mix(uHalo, uCore, g) * g * vA * 1.6, 1.);
}`;

// ---------------------------------------------------------------- build

function cardGeometry(margin: number): THREE.BufferGeometry {
  const pts: number[] = [];
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= MESH_ROWS; j++)
    for (let i = 0; i <= MESH_COLS; i++) {
      const x = -HW - margin + ((CARD_W + 2 * margin) * i) / MESH_COLS;
      const y = -HH - margin + ((CARD_H + 2 * margin) * j) / MESH_ROWS;
      pts.push(x, y);
      pos.push(x, y, 0);
    }
  for (let j = 0; j < MESH_ROWS; j++)
    for (let i = 0; i < MESH_COLS; i++) {
      const a = j * (MESH_COLS + 1) + i;
      const b = a + 1;
      const c = a + MESH_COLS + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(pts, 2));
  g.setIndex(idx);
  return g;
}

function beamGeometry(): THREE.BufferGeometry {
  // one strip from just inside the panel's top (the glow spills onto it) up into the sky
  const pts = [-320, -HH + 150, 320, -HH + 150, -320, -HH - SKY_PX - 80, 320, -HH - SKY_PX - 80];
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [pts[0], pts[1], 0, pts[2], pts[3], 0, pts[4], pts[5], 0, pts[6], pts[7], 0],
      3,
    ),
  );
  g.setAttribute('aP', new THREE.Float32BufferAttribute(pts, 2));
  g.setIndex([0, 2, 1, 1, 2, 3]);
  return g;
}

const rand = (i: number, n: number) => {
  const s = Math.sin(i * 127.1 + n * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * The showcase round `centre` (the car's stage). The panels stand on its far side as seen from `eye` (the projects
 * camera), facing it. `presence(scroll)` says how much the projects view is on screen.
 */
export function createOrbit(
  centre: THREE.Vector3,
  eye: THREE.Vector3,
  presence: (scroll: number) => number,
): Orbit {
  const root = new THREE.Group();
  root.name = 'orbit-showcase';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const n = PROJECTS.length;
  const carousel = new Carousel(n, still, 0);
  const front = Math.atan2(eye.z - centre.z, eye.x - centre.x) + Math.PI; // behind the car, seen from the eye
  const ringCentre = new THREE.Vector3(centre.x, 0, centre.z);

  const pal = {
    halo: new THREE.Color(0.18, 0.42, 1),
    core: new THREE.Color(0.86, 0.93, 1),
    violet: new THREE.Color(0.42, 0.3, 1),
    gain: 1,
  };
  const env = { value: new THREE.CubeTexture() as THREE.CubeTexture };
  const envs: { night?: THREE.CubeTexture; day?: THREE.CubeTexture } = {};

  // faces: one canvas per project (drawn when it changes), one texture each
  const newFace = () => {
    const cv = document.createElement('canvas');
    cv.width = Math.round(CARD_W * FACE_SCALE);
    cv.height = Math.round(CARD_H * FACE_SCALE);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false; // the panel's v runs down, like the canvas
    tex.anisotropy = 4;
    return { cv, ctx: cv.getContext('2d')!, tex, drawn: -1 };
  };
  const faces = PROJECTS.map(newFace);
  // the same faces in the other palette, made when the day/night brush first needs them
  let others: typeof faces | null = null;

  const geo = cardGeometry(24);
  const edgeGeo = cardGeometry(MESH_MARGIN);
  const common = {
    uFront: { value: front },
    uStep: { value: STEP },
    uR: { value: ORBIT.radius },
    uK: { value: K },
    uY: { value: CENTRE_Y },
    uCentre: { value: ringCentre },
  };
  // the feet the panels stand on: low dark blocks with a lit strip, like the stage's own lip
  const footGeo = new THREE.BoxGeometry((CARD_W / K) * 0.7, ORBIT.lift, 0.3);
  footGeo.translate(0, ORBIT.lift / 2, 0);
  const stripGeo = new THREE.BoxGeometry((CARD_W / K) * 0.7, 0.025, 0.02);
  const footMat = new THREE.MeshStandardMaterial({
    color: '#0b0c10',
    roughness: 0.35,
    metalness: 0.7,
  });

  const cards = PROJECTS.map((_, i) => {
    const u = {
      ...shared,
      ...common,
      uTheta: { value: front },
      uTex: { value: faces[i].tex },
      uEnv: env,
      uEnvK: { value: 0 },
      uGlow: { value: 1 },
      uH: { value: new THREE.Vector2(HW, HH) },
      uCut: { value: CUT },
      uA: { value: 0 },
      uCore: { value: 1 },
    };
    const core = new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: CARD_VERT,
      fragmentShader: CARD_FRAG,
      side: THREE.DoubleSide,
    });
    const margin = new THREE.ShaderMaterial({
      uniforms: { ...u, uCore: { value: 0 } },
      vertexShader: CARD_VERT,
      fragmentShader: CARD_FRAG,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const a = new THREE.Mesh(geo, core);
    const b = new THREE.Mesh(geo, margin);
    for (const m of [a, b]) {
      m.frustumCulled = false;
      root.add(m);
    }
    b.renderOrder = 2;
    const foot = new THREE.Mesh(footGeo, footMat);
    const stripMat = new THREE.MeshBasicMaterial({ color: '#19f0ff', toneMapped: false });
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.position.set(0, ORBIT.lift - 0.03, 0.16);
    foot.add(strip);
    foot.receiveShadow = true;
    root.add(foot);
    return { core: a, margin: b, foot, stripMat, strip: 1, u, uMargin: margin.uniforms };
  });

  // the light round the lit panel: the same arc a hair nearer the stage
  const edgeU = {
    ...shared,
    ...common,
    uR: { value: ORBIT.radius - 0.02 },
    uTheta: { value: front },
    uT: { value: 0 },
    uIgn: { value: 0 },
    uLit: { value: 0 },
    uA: { value: 1 },
    uGain: { value: 0.8 },
    uHalo: { value: pal.halo },
    uCore: { value: pal.core },
    uViolet: { value: pal.violet },
  };
  const edge = new THREE.Mesh(
    edgeGeo,
    new THREE.ShaderMaterial({
      uniforms: edgeU,
      vertexShader: CARD_VERT,
      fragmentShader: EDGE_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  edge.frustumCulled = false;
  edge.renderOrder = 3;
  root.add(edge);

  // the beam: just behind the panel's plane, so the solid panel covers the glow spilling down onto it
  const anchor = new THREE.Vector3();
  const beamU = {
    ...shared,
    uAnchor: { value: anchor },
    uK: { value: K },
    uT: { value: 0 },
    uFlow: { value: still ? 0 : 1 },
    uReach: { value: 0 },
    uBeam: { value: 1 },
    uGain: { value: 0.55 },
    uGlow: { value: 0.55 },
    uHalo: { value: pal.halo },
    uCore: { value: pal.core },
    uViolet: { value: pal.violet },
  };
  const beam = new THREE.Mesh(
    beamGeometry(),
    new THREE.ShaderMaterial({
      uniforms: beamU,
      vertexShader: BEAM_VERT,
      fragmentShader: BEAM_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  beam.frustumCulled = false;
  beam.renderOrder = 1;
  root.add(beam);

  // sparks: 70 points climbing the beam
  const sGeo = new THREE.BufferGeometry();
  const aS: number[] = [];
  const aT: number[] = [];
  for (let i = 0; i < 70; i++) {
    aS.push(0, rand(i, 2), 0.12 + rand(i, 3) * 0.22, rand(i, 4) - 0.5);
    aT.push(0.6 + rand(i, 5) * 1.6, rand(i, 6) * 6.28);
  }
  sGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Array(70 * 3).fill(0), 3));
  sGeo.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 4));
  sGeo.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 2));
  const sparkU = {
    uAnchor: { value: anchor },
    uK: { value: K },
    uT: { value: 0 },
    uReach: { value: 0 },
    uStrength: { value: 1 },
    uScale: { value: 800 },
    uHalo: { value: pal.halo },
    uCore: { value: pal.core },
  };
  const sparks = new THREE.Points(
    sGeo,
    new THREE.ShaderMaterial({
      uniforms: sparkU,
      vertexShader: SPARK_VERT,
      fragmentShader: SPARK_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sparks.frustumCulled = false;
  sparks.renderOrder = 4;
  sparks.visible = !still;
  root.add(sparks);

  // ---------------------------------------------------------------- state
  let t = still ? STILL_T : 0;
  let started = still;
  let here = 0;
  let wasOn = false;
  let covered = false;
  let coverTimer = 0;
  let faceClock = 0;
  let lastLit = carousel.litCard();
  let switchAt = -10;
  let beamA = 0;
  let camera: THREE.PerspectiveCamera | null = null;
  let W = 1;
  let H = 1;
  let PR = 1;
  let fontsIn = false;
  const holds = new Set<string>();
  const listeners = new Set<() => void>();
  let shownCentre = carousel.centre();
  const els: { progress?: HTMLElement | null; proxy?: HTMLElement | null } = {};
  void document.fonts?.ready.then(() => {
    fontsIn = true;
    faces.forEach((f) => (f.drawn = -1));
  });

  const thetaOf = (p: number) => front + p * STEP;
  const emit = () => listeners.forEach((f) => f());
  const syncPaused = () => (carousel.paused = holds.size > 0);
  holds.add('away');
  syncPaused();

  const v = new THREE.Vector3();
  const project = (th: number, yPx: number, xPx = 0) => {
    const a = th + xPx / K / ORBIT.radius;
    v.set(
      centre.x + Math.cos(a) * ORBIT.radius,
      CENTRE_Y - yPx / K,
      centre.z + Math.sin(a) * ORBIT.radius,
    );
    if (!camera) return null;
    v.project(camera);
    return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H, z: v.z };
  };

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  const api: OrbitApi = {
    carousel,
    still,
    get presence() {
      return here;
    },
    hit(x, y) {
      if (!camera || here < 0.5 || covered) return null;
      ndc.set((x / W) * 2 - 1, -(y / H) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      // the arc as a cylinder about the vertical through the stage: the panels are on its far wall
      const o = ray.ray.origin;
      const d = ray.ray.direction;
      const ox = o.x - centre.x;
      const oz = o.z - centre.z;
      const A = d.x * d.x + d.z * d.z;
      const B = 2 * (ox * d.x + oz * d.z);
      const C = ox * ox + oz * oz - ORBIT.radius * ORBIT.radius;
      const disc = B * B - 4 * A * C;
      if (disc < 0 || A < 1e-9) return null;
      const s = (-B + Math.sqrt(disc)) / (2 * A);
      if (s < 0) return null;
      const hx = ox + d.x * s;
      const hz = oz + d.z * s;
      const hy = o.y + d.y * s;
      if (Math.abs(hy - CENTRE_Y) * K > HH) return null;
      const th = Math.atan2(hz, hx);
      const o2 = carousel.pos();
      for (let i = 0; i < n; i++) {
        const p = slot(i, o2, n);
        if (Math.abs(p) >= VISIBLE) continue;
        let da = th - thetaOf(p);
        da = Math.atan2(Math.sin(da), Math.cos(da));
        if (Math.abs(da) * ORBIT.radius * K <= HW)
          return { index: i, front: i === carousel.centre() && Math.abs(p) < 0.5 };
      }
      return null;
    },
    frontRect() {
      if (!camera) return null;
      const th = thetaOf(slot(carousel.centre(), carousel.pos(), n));
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (const xp of [-HW, -HW / 2, 0, HW / 2, HW])
        for (const yp of [-HH, HH]) {
          const s = project(th, yp, xp);
          if (!s || s.z > 1) return null;
          x0 = Math.min(x0, s.x);
          x1 = Math.max(x1, s.x);
          y0 = Math.min(y0, s.y);
          y1 = Math.max(y1, s.y);
        }
      return new DOMRect(x0, y0, x1 - x0, y1 - y0);
    },
    pxPerCard() {
      const a = project(front, 0);
      const b = project(front + STEP, 0);
      return a && b ? Math.max(40, Math.hypot(a.x - b.x, a.y - b.y)) : 300;
    },
    setCovered(on) {
      covered = on;
      if (on) holds.add('page');
      else holds.delete('page');
      syncPaused();
      coverTimer = on ? 0.75 : 0; // the page opens out of the panel: draw it until the page covers the view
      if (!on) root.visible = here > 0.002;
    },
    hold(reason, on) {
      if (on) holds.add(reason);
      else holds.delete(reason);
      syncPaused();
    },
    bind(e) {
      Object.assign(els, e);
    },
    listen(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    palette: null,
    otherPalette: null,
  };

  const accentOf = (i: number, p = api.palette) => {
    const a = PROJECTS[i].accent;
    return p?.accents.get(a) ?? a;
  };
  const show = (p: ScenePalette) => {
    pal.halo.copy(p.halo);
    pal.core.copy(p.core);
    pal.violet.copy(p.violet);
    pal.gain = p.beamStrength;
    env.value = (p.mode === 'day' ? envs.day : envs.night) ?? env.value;
  };

  function update(ctx: FrameCtx) {
    camera = ctx.camera;
    here = presence(ctx.scroll);
    const on = here > 0.6;
    if (on !== wasOn) {
      wasOn = on;
      api.hold('away', !on);
      if (on) started = true;
      emit();
    }
    if (covered && coverTimer > 0) {
      coverTimer -= ctx.dt;
      if (coverTimer <= 0) root.visible = false;
    }
    if (covered && coverTimer <= 0) return;
    // the panels are part of the plaza: there whenever the camera is near, playing when the projects view is up
    const near = ctx.camera.position.distanceTo(centre) < 160;
    root.visible = near;
    if (!near) return;

    if (started && !still && here > 0.2) {
      const dt = Math.min(ctx.dt, 0.1);
      t += dt;
      carousel.tick(dt);
    }
    const L = intro(still ? STILL_T : started ? t : 0);
    // before the first visit the panels stand dark: they light up as the intro plays
    const power = started || still ? L.cards : 0;
    const o = carousel.pos();
    const lit = carousel.litCard();
    if (lit !== lastLit) {
      lastLit = lit;
      switchAt = t;
    }
    const c = carousel.centre();
    if (c !== shownCentre) {
      shownCentre = c;
      emit();
    }

    // panels: place, visibility and their faces (the front one every frame, the rest at 10 fps)
    faceClock += ctx.dt;
    const tick10 = faceClock > 0.1;
    if (tick10) faceClock = 0;
    if (part.brushed) others ??= PROJECTS.map(newFace);
    for (let i = 0; i < n; i++) {
      const p = slot(i, o, n);
      const ap = Math.abs(p);
      const vis = ap < VISIBLE;
      const card = cards[i];
      card.core.visible = card.margin.visible = card.foot.visible = vis;
      if (!vis) continue;
      const th = thetaOf(p);
      card.u.uTheta.value = th;
      card.uMargin.uTheta.value = th;
      // the far panels fade out where the arc runs out, never pop
      const a = 1 - prog(ap, 1.35, VISIBLE);
      card.u.uA.value = card.uMargin.uA.value = a;
      card.u.uGlow.value = card.uMargin.uGlow.value = 0.08 + 0.92 * power;
      card.foot.position.set(
        centre.x + Math.cos(th) * ORBIT.radius,
        0,
        centre.z + Math.sin(th) * ORBIT.radius,
      );
      card.foot.rotation.y = -th - Math.PI / 2; // its long side along the arc, +z toward the stage
      card.strip = 1.5 * (0.15 + 0.85 * power) * a;
      card.stripMat.color.set(accentOf(i)).multiplyScalar(card.strip);
      const f = faces[i];
      if (fontsIn && (f.drawn < 0 || ((ap < 0.6 || tick10) && !still))) {
        drawFace(f.ctx, PROJECTS[i], i, carousel.cardTime(i), t, started || still ? L.content : 0);
        f.tex.needsUpdate = true;
        f.drawn = t;
      }
      const g = others?.[i];
      if (
        g &&
        part.brushed &&
        fontsIn &&
        api.palette &&
        api.otherPalette &&
        (g.drawn < 0 || (tick10 && !still))
      ) {
        facePalette(api.otherPalette);
        drawFace(g.ctx, PROJECTS[i], i, carousel.cardTime(i), t, started || still ? L.content : 0);
        facePalette(api.palette);
        g.tex.needsUpdate = true;
        g.drawn = t;
      }
    }

    // the edge light and the beam follow the lit panel; they fade as it leaves the front and across a switch
    const pl = slot(lit, o, n);
    const thL = thetaOf(pl);
    const leave = 1 - prog(Math.abs(pl), 0.12, 0.45);
    const fade = still ? 1 : t - switchAt < 0.1 ? 0 : Math.min(1, (t - switchAt - 0.1) / 0.1);
    beamA = carousel.beam() * leave * fade * Math.min(1, here * 1.5);
    edgeU.uTheta.value = thL;
    edgeU.uT.value = t;
    edgeU.uIgn.value = still ? 1 : carousel.ign();
    edgeU.uLit.value = L.lit;
    edgeU.uA.value = power * leave * Math.min(1, here * 1.5);
    edge.visible = edgeU.uA.value > 0.003;

    const rB = ORBIT.radius + 0.04;
    anchor.set(centre.x + Math.cos(thL) * rB, CENTRE_Y, centre.z + Math.sin(thL) * rB);
    // the beam shoots up from the panel once it's lit, and reaches the sky
    const reach = still ? SKY_PX : started ? (SKY_PX + 80) * easeInQuad(prog(t, 0.55, 1.35)) : 0;
    beamU.uT.value = t;
    beamU.uReach.value = reach;
    beamU.uBeam.value = beamA * (0.4 + 0.6 * L.lit);
    beamU.uGain.value = 0.55 * pal.gain;
    beam.visible = beamA > 0.003 && reach > 1;
    sparkU.uT.value = t;
    sparkU.uReach.value = reach;
    sparkU.uStrength.value = beamA * pal.gain;
    sparkU.uScale.value = (H * PR * (camera.projectionMatrix.elements[5] || 1)) / 2;

    // the DOM bits: the hold line and the proxy button over the front panel
    if (els.progress)
      els.progress.style.transform = `scaleX(${still ? 1 : carousel.holdProgress().toFixed(4)})`;
    if (els.proxy) {
      const r = on ? api.frontRect() : null;
      if (r) {
        els.proxy.style.transform = `translate(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px)`;
        els.proxy.style.width = `${r.width.toFixed(1)}px`;
        els.proxy.style.height = `${r.height.toFixed(1)}px`;
        els.proxy.style.visibility = 'visible';
      } else els.proxy.style.visibility = 'hidden';
    }
  }

  const part: Orbit = {
    object: root,
    api,
    update,
    brushed: false,
    setPalette(p, other) {
      api.palette = p;
      api.otherPalette = other;
      show(p);
      for (const f of [...faces, ...(others ?? [])]) f.drawn = -1;
      emit();
    },
    flip(on) {
      const p = on ? api.otherPalette : api.palette;
      if (!p || !root.visible) return;
      show(p);
      beamU.uGain.value = 0.55 * pal.gain;
      sparkU.uStrength.value = beamA * pal.gain;
      cards.forEach((card, i) => {
        const f = on && others && others[i].drawn >= 0 ? others[i] : faces[i];
        card.u.uTex.value = card.uMargin.uTex.value = f.tex;
        card.stripMat.color.set(accentOf(i, p)).multiplyScalar(card.strip);
      });
    },
    setEnvironment(cube, night = true) {
      envs[night ? 'night' : 'day'] = cube;
      if (night) env.value = cube;
      cards.forEach((c) => (c.u.uEnvK.value = c.uMargin.uEnvK.value = 0.18));
    },
    setSize(w, h, pr) {
      W = w;
      H = h;
      PR = pr;
    },
    dispose() {
      for (const f of [...faces, ...(others ?? [])]) f.tex.dispose();
      footGeo.dispose();
      stripGeo.dispose();
      edgeGeo.dispose();
    },
  };
  return part;
}
