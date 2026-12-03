/**
 * Neon signage (Brief §4, §7.3): original text only (team, engineering and Japanese words,
 * never brands). Every sign is drawn once into one atlas CanvasTexture and shown as one
 * instanced plane draw; per instance: atlas rect, colour, and an animation mode
 * (0 steady, 1 scrolling ticker, 2 flicker with ≤ 3 dropouts/s). Signs hang on the deck-facing
 * facades of near and mid buildings, chosen deterministically.
 */
import {
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector3,
} from 'three';
import { createRng, range } from '@core/utils/random';
import { markBloom } from '../postfx';
import type { TierConfig } from '../quality';
import type { SceneTheme } from '../types';
import { createSurface, drawWithFonts, fitFont, FONT_CJK, FONT_DISPLAY, FONT_MONO } from './canvas';
import { OUTPUT, NOISE } from './glsl';
import { STREET_Y } from './layout';
import type { Building } from './skylineLayout';
import type { WorldContext, WorldPart } from './types';

/** The sign texts: the only strings drawn on signs (grep target for the brand check). */
export const SIGN_TEXTS = [
  { text: 'ORION', vertical: false, anim: 0, font: 'display' },
  { text: 'CAN-FD', vertical: false, anim: 2, font: 'mono' },
  { text: 'STM32H7', vertical: false, anim: 0, font: 'mono' },
  { text: '推進', vertical: true, anim: 0, font: 'cjk' },
  { text: 'データ', vertical: true, anim: 2, font: 'cjk' },
  { text: '零号', vertical: true, anim: 0, font: 'cjk' },
  { text: 'TELEMETRY · 190+ CH · 0x1A3 · ', vertical: false, anim: 1, font: 'mono' },
  { text: '回路', vertical: true, anim: 0, font: 'cjk' },
  { text: 'BMS · CELLS', vertical: false, anim: 2, font: 'mono' },
  { text: '駆動', vertical: true, anim: 0, font: 'cjk' },
  { text: '推進力 · 制御 · 計測 · ', vertical: false, anim: 1, font: 'cjk' },
  { text: 'LIDAR', vertical: false, anim: 0, font: 'display' },
] as const;

const FAMILY = { display: FONT_DISPLAY, mono: FONT_MONO, cjk: FONT_CJK } as const;
const ATLAS = 1024;
/** Cells: horizontal 512×128, vertical 128×512. Shelf-packed in the order above. */
const H_CELL = [512, 128] as const;
const V_CELL = [128, 512] as const;

function layoutAtlas(): Array<[x: number, y: number, w: number, h: number]> {
  const rects: Array<[number, number, number, number]> = [];
  let hx = 0;
  let hy = 0; // horizontal shelf: top half
  let vx = 0; // vertical shelf: bottom half
  for (const s of SIGN_TEXTS) {
    if (s.vertical) {
      rects.push([vx, ATLAS - V_CELL[1], V_CELL[0], V_CELL[1]]);
      vx += V_CELL[0];
    } else {
      if (hx + H_CELL[0] > ATLAS) {
        hx = 0;
        hy += H_CELL[1];
      }
      rects.push([hx, hy, H_CELL[0], H_CELL[1]]);
      hx += H_CELL[0];
    }
  }
  return rects;
}

function drawAtlas(g: CanvasRenderingContext2D, rects: ReturnType<typeof layoutAtlas>) {
  g.clearRect(0, 0, ATLAS, ATLAS);
  SIGN_TEXTS.forEach((s, i) => {
    const [x, y, w, h] = rects[i]!;
    const pad = 10;
    // Dark backing panel with a thin tube border (white: tinted per instance in the shader).
    g.fillStyle = 'rgba(0,0,0,0.6)';
    g.fillRect(x + 2, y + 2, w - 4, h - 4);
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 3;
    if (s.anim !== 1) g.strokeRect(x + pad / 2, y + pad / 2, w - pad, h - pad);
    g.fillStyle = '#fff';
    g.shadowColor = '#fff';
    g.shadowBlur = 12;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const family = FAMILY[s.font];
    if (s.vertical) {
      const chars = [...s.text];
      const size = Math.min(w - pad * 3, (h - pad * 3) / chars.length);
      g.font = `700 ${size}px ${family}`;
      chars.forEach((c, k) =>
        g.fillText(
          c,
          x + w / 2,
          y + pad * 1.5 + size * (k + 0.5) + (h - pad * 3 - size * chars.length) / 2,
        ),
      );
    } else if (s.anim === 1) {
      // Ticker: the text spans exactly one cell width so wrapping is seamless.
      const size = fitFont(g, s.text, family, 600, w, h * 0.55);
      g.font = `600 ${size}px ${family}`;
      g.textAlign = 'left';
      g.fillText(s.text, x, y + h / 2, w);
    } else {
      const size = fitFont(g, s.text, family, 700, w - pad * 4, h * 0.62);
      g.font = `700 ${size}px ${family}`;
      g.fillText(s.text, x + w / 2, y + h / 2);
    }
    g.shadowBlur = 0;
  });
}

const SIGN_COUNT = 32;

export function createSignage(ctx: WorldContext, buildings: Building[][]): WorldPart {
  const surface = createSurface(ATLAS, ATLAS);
  const rects = layoutAtlas();
  drawWithFonts(surface, (g) => drawAtlas(g, rects));

  const material = new ShaderMaterial({
    name: 'signage',
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    fog: true,
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.fog),
      uAtlas: { value: surface.texture },
      uTime: { value: 0 },
      uAnimate: { value: 1 },
      uGlow: { value: 2.2 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aRect;
      attribute vec3 aAnim; // mode, speed, seed
      varying vec2 vUv;
      varying vec4 vRect;
      varying vec3 vAnim;
      varying vec3 vTint;
      varying float vDist;
      void main() {
        vUv = uv;
        vRect = aRect;
        vAnim = aAnim;
        vTint = instanceColor;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      uniform float uTime, uAnimate, uGlow, fogDensity;
      uniform vec3 fogColor;
      varying vec2 vUv;
      varying vec4 vRect;
      varying vec3 vAnim;
      varying vec3 vTint;
      varying float vDist;
      ${NOISE}
      void main() {
        vec2 uv = vUv;
        if (vAnim.x > 0.5 && vAnim.x < 1.5) uv.x = fract(uv.x + uTime * vAnim.y * uAnimate);
        vec4 tex = texture2D(uAtlas, vRect.xy + uv * vRect.zw);
        float on = 1.0;
        // Flicker: brief dropouts gated to ≤ 3 per second (seizure-safe, Brief §15).
        if (vAnim.x > 1.5 && uAnimate > 0.5) {
          float slot = floor(uTime * 3.0);
          on = 1.0 - step(0.7, hash11(slot + vAnim.z * 17.0)) * step(0.5, fract(uTime * 3.0)) * 0.85;
        }
        vec3 col = tex.rgb * vTint * uGlow * on;
        gl_FragColor = vec4(col, tex.a);
        ${OUTPUT}
        float fogF = 1.0 - exp(-fogDensity * fogDensity * vDist * vDist);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * tex.a, fogF);
      }
    `,
  });

  // Placement: buildings visible from the deck (flanking the vista, not too far), nearest
  // first. Horizontal signs face the deck; vertical blade signs hang on the side facing x = 0.
  const rng = createRng(0x5167);
  const hosts = [...buildings[0]!, ...buildings[1]!]
    .filter((b) => b.w > 9 && Math.abs(b.x) < 150 && b.z > -210 && STREET_Y + b.h > -25)
    .sort((a, b) => Math.hypot(a.x, a.z + 40) - Math.hypot(b.x, b.z + 40));
  const count = Math.min(SIGN_COUNT, hosts.length);
  const mesh = new InstancedMesh(new PlaneGeometry(1, 1), material, count);
  mesh.name = 'signage';
  const rect = new Float32Array(count * 4);
  const anim = new Float32Array(count * 3);
  const which: number[] = [];
  const m = new Matrix4();
  const q = new Quaternion();
  const yAxis = new Vector3(0, 1, 0);
  for (let i = 0; i < count; i++) {
    const b = hosts[i]!;
    const si = i % SIGN_TEXTS.length;
    const s = SIGN_TEXTS[si]!;
    const far = b.z < -120 ? 1.7 : 1;
    const [w, h] = s.vertical ? [3.4 * far, 12.6 * far] : [14 * far, 3.5 * far];
    const span = s.vertical ? b.d : b.w;
    const fw = Math.min(w, span * 0.8);
    const fh = (h * fw) / w;
    const top = STREET_Y + b.h;
    const y = range(rng, top - 28, top - fh / 2 - 1.5);
    if (s.vertical && Math.abs(b.x) > 12) {
      const side = Math.sign(b.x); // face the corridor
      const z = b.z + range(rng, -(b.d - fw) / 2, (b.d - fw) / 2);
      q.setFromAxisAngle(yAxis, -side * (Math.PI / 2));
      m.compose(new Vector3(b.x - side * (b.w / 2 + 0.15), y, z), q, new Vector3(fw, fh, 1));
    } else {
      const x = b.x + range(rng, -(b.w - fw) / 2, (b.w - fw) / 2);
      q.identity();
      m.compose(new Vector3(x, y, b.z + b.d / 2 + 0.15), q, new Vector3(fw, fh, 1));
    }
    mesh.setMatrixAt(i, m);
    const [rx, ry, rw, rh] = rects[si]!;
    // Canvas y runs down; texture v runs up (flipY).
    rect.set([rx / ATLAS, 1 - (ry + rh) / ATLAS, rw / ATLAS, rh / ATLAS], i * 4);
    anim.set([s.anim, s.anim === 1 ? range(rng, 0.05, 0.12) : 0, rng()], i * 3);
    which.push(i);
  }
  mesh.geometry.setAttribute('aRect', new InstancedBufferAttribute(rect, 4));
  mesh.geometry.setAttribute('aAnim', new InstancedBufferAttribute(anim, 3));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.matrixAutoUpdate = false;
  markBloom(mesh);
  ctx.root.add(mesh);

  const c = new Color();
  const applyTheme = (t: SceneTheme) => {
    which.forEach((i) => mesh.setColorAt(i, c.set(t.neon[(i * 7) % 4]!)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  const setTier = (tier: TierConfig) => {
    material.uniforms.uAnimate!.value = tier.staticSkyline || ctx.reducedMotion ? 0 : 1;
  };
  applyTheme(ctx.theme);
  setTier(ctx.tier);
  return {
    applyTheme,
    setTier,
    update(_dt, t) {
      material.uniforms.uTime!.value = t;
    },
  };
}
