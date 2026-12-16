import * as THREE from 'three';
import { GLSL_COMMON, GLSL_OUTPUT, shared } from '../shared';

// Holographic billboards: a CanvasTexture drawn once, shown through a shader that adds
// scanlines, a travelling bright band, occasional horizontal glitch slices and a soft
// projector falloff at the edges. Additive, so it reads as light rather than a screen.

const vert = /* glsl */ `
varying vec2 vUv; varying vec3 vW;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const frag = /* glsl */ `
${GLSL_COMMON}
uniform sampler2D uMap;
uniform vec3 uTint;
uniform float uGain;
uniform float uSeed;
uniform float uHover;
varying vec2 vUv; varying vec3 vW;
void main(){
  vec2 uv = vUv;
  float t = uTime + uSeed * 13.0;
  // glitch: a few frames every few seconds shift thin slices sideways
  float burst = step(0.93, hash11(floor(t * 2.5)));
  float slice = step(0.75, hash12(vec2(floor(uv.y * 24.0), floor(t * 20.0))));
  uv.x += (hash11(floor(t * 20.0) + floor(uv.y * 24.0)) - 0.5) * 0.06 * burst * slice;
  vec4 tex = texture2D(uMap, uv);
  float r = texture2D(uMap, uv + vec2(0.004 * (1.0 + burst * 3.0), 0.0)).r;
  float b = texture2D(uMap, uv - vec2(0.004 * (1.0 + burst * 3.0), 0.0)).b;
  vec3 c = vec3(r, tex.g, b);
  float scan = 0.72 + 0.28 * sin(vUv.y * 420.0 - t * 6.0);
  float band = smoothstep(0.08, 0.0, abs(fract(vUv.y - t * 0.12) - 0.5) - 0.42) * 0.6;
  float edge = smoothstep(0.0, 0.03, vUv.x) * smoothstep(1.0, 0.97, vUv.x) * smoothstep(0.0, 0.04, vUv.y) * smoothstep(1.0, 0.96, vUv.y);
  float flick = 0.92 + 0.08 * sin(t * 37.0) * sin(t * 11.0);
  vec3 col = (c * uTint * (scan + band) + uTint * 0.035) * edge * flick * uGain * (1.0 + uHover * 0.8);
  float d = length(vW - cameraPosition);
  col *= exp(-pow(d * uFogDensity, 1.6) * 0.8);
  // by day the projection needs a dark field behind it to read: it is smoked glass, like the billboard
  gl_FragColor = vec4(col * (1.0 + 0.35 * uDay), 0.8 * uDay * edge);
  ${GLSL_OUTPUT}
}
`;

// Glass neon sign: a smoked-glass panel (it darkens what is behind it instead of adding a glow
// veil), a neon-tube border that breathes and very rarely stutters like a real tube, content lit
// as neon, and a slow specular sweep across the glass. Output is premultiplied: colour adds,
// alpha darkens the background.
const glassFrag = /* glsl */ `
${GLSL_COMMON}
uniform sampler2D uMap;
uniform vec3 uTint;
uniform float uGain;
uniform float uSeed;
uniform float uHover;
uniform vec2 uSize;
varying vec2 vUv; varying vec3 vW;
void main(){
  float t = uTime + uSeed * 13.0;
  vec3 tex = texture2D(uMap, vUv).rgb;
  float ink = max(max(tex.r, tex.g), tex.b);
  // distance to the panel edge in metres, for a tube of constant real thickness
  vec2 pm = vUv * uSize;
  float de = min(min(pm.x, uSize.x - pm.x), min(pm.y, uSize.y - pm.y));
  float tube = exp(-pow((de - 0.35) / 0.07, 2.0));
  float halo = exp(-max(de - 0.35, 0.0) * 1.6) * 0.18;
  float stutter = step(0.985, hash11(floor(t * 8.0))) * step(0.5, hash11(floor(t * 40.0)));
  float breathe = (0.9 + 0.1 * sin(t * 1.3)) * (1.0 - 0.6 * stutter);
  vec3 neon = uTint * (tube * 2.6 + halo) * breathe;
  // content: neon-coloured, with a soft inner glow and gentle scanlines
  float scan = 0.88 + 0.12 * sin(vUv.y * uSize.y * 9.0 - t * 2.0);
  vec3 content = mix(uTint, vec3(1.0), 0.35 * ink) * ink * scan * 1.4;
  // specular sweep: a wide diagonal sheen drifting across the glass every ~12 s
  float sx = vUv.x + vUv.y * 0.35 - fract(t / 12.0) * 2.2 + 0.4;
  float sweep = exp(-sx * sx * 40.0) * 0.12;
  vec3 V = normalize(cameraPosition - vW);
  float sheen = 0.04 + 0.25 * pow(1.0 - abs(dot(V, normalize(cross(dFdx(vW), dFdy(vW))))), 4.0);
  vec3 glass = uTint * 0.018 + vec3(0.6, 0.8, 1.0) * (sweep + sheen * 0.15);
  vec3 col = (glass + content + neon) * uGain * (1.0 + uHover * 0.6);
  float d = length(vW - cameraPosition);
  col *= exp(-pow(d * uFogDensity, 1.6) * 0.8);
  col *= 1.0 + 0.35 * uDay;
  float alpha = mix(0.55, 0.9, uDay); // how much the smoked glass darkens the building behind
  gl_FragColor = vec4(col, alpha);
  ${GLSL_OUTPUT}
}
`;

export interface Hologram {
  mesh: THREE.Mesh;
  texture: THREE.CanvasTexture;
  material: THREE.ShaderMaterial;
  setHover(v: number): void;
}

export function createHologram(opts: {
  width: number;
  height: number;
  px: number;
  tint: THREE.Color;
  gain?: number;
  glass?: boolean;
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void;
}): Hologram {
  const cw = opts.px;
  const ch = Math.round((opts.px * opts.height) / opts.width);
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, cw, ch);
  opts.draw(g, cw, ch);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.ShaderMaterial({
    name: opts.glass ? 'hologram-glass' : 'hologram',
    vertexShader: vert,
    fragmentShader: opts.glass ? glassFrag : frag,
    uniforms: {
      ...shared,
      uMap: { value: texture },
      uTint: { value: opts.tint },
      uGain: { value: (opts.gain ?? 1.6) * 0.6 },
      uSeed: { value: Math.random() },
      uHover: { value: 0 },
      uSize: { value: new THREE.Vector2(opts.width, opts.height) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    // premultiplied: colour adds, alpha darkens what is behind (the plain hologram's is 0 at night: pure light)
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(opts.width, opts.height), material);
  mesh.renderOrder = 6;
  return { mesh, texture, material, setHover: (v) => (material.uniforms.uHover.value = v) };
}

// ---- canvas drawing helpers shared by every hologram ----
export const HOLO_FONT = '"Chakra Petch", "Yu Gothic UI", sans-serif';
export const MONO_FONT = '"IBM Plex Mono", ui-monospace, Consolas, monospace';

export function holoFrame(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = Math.max(2, w / 400);
  const c = w * 0.04;
  g.beginPath();
  // cut-corner frame
  g.moveTo(c, 6);
  g.lineTo(w - 6, 6);
  g.lineTo(w - 6, h - c);
  g.lineTo(w - c, h - 6);
  g.lineTo(6, h - 6);
  g.lineTo(6, c);
  g.closePath();
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.06)';
  g.fill();
  // tick marks along the top
  g.fillStyle = 'rgba(255,255,255,0.7)';
  for (let x = c + 10; x < w * 0.35; x += w / 60) g.fillRect(x, 16, 2, 10);
}

export function holoText(
  g: CanvasRenderingContext2D,
  txt: string,
  x: number,
  y: number,
  size: number,
  opts: {
    mono?: boolean;
    weight?: number;
    alpha?: number;
    align?: CanvasTextAlign;
    max?: number;
  } = {},
): void {
  g.font = `${opts.weight ?? 600} ${size}px ${opts.mono ? MONO_FONT : HOLO_FONT}`;
  g.textAlign = opts.align ?? 'left';
  g.textBaseline = 'alphabetic';
  g.fillStyle = `rgba(255,255,255,${opts.alpha ?? 1})`;
  g.shadowColor = 'rgba(255,255,255,0.8)';
  g.shadowBlur = size * 0.25;
  g.fillText(txt, x, y, opts.max);
  g.shadowBlur = 0;
}
