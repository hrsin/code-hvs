/**
 * Drifting dust / falling rain as one Points draw call. Positions loop inside a box around the
 * deck entirely in the vertex shader, so the CPU does nothing per frame. The tier scales the
 * draw range (allocated once at the maximum), and the theme blends dust ↔ rain.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  ShaderMaterial,
} from 'three';
import type { TierConfig } from '../quality';
import type { SceneTheme } from '../types';
import { OUTPUT } from './glsl';
import type { WorldContext, WorldPart } from './types';

export const MAX_PARTICLES = 6000;
/** Box the particles live in (world units): x, y, z min and size. */
const BOX = { min: [-70, -30, -90], size: [140, 60, 110] } as const;

export function createParticles(ctx: WorldContext): WorldPart {
  const seeds = new Float32Array(MAX_PARTICLES * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(seeds, 3));
  const material = new ShaderMaterial({
    name: 'particles',
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new Color() },
      uOpacity: { value: 0.4 },
      uRain: { value: 1 },
      uPixelRatio: { value: 1 },
      uMin: { value: BOX.min },
      uSize: { value: BOX.size },
    },
    vertexShader: /* glsl */ `
      uniform float uTime, uRain, uPixelRatio;
      uniform vec3 uMin, uSize;
      varying float vFade;
      void main() {
        vec3 s = position; // three random 0–1 seeds
        float speed = mix(0.6, 28.0, uRain) * (0.6 + 0.4 * s.x);
        vec3 p = s * uSize;
        p.y = mod(p.y - uTime * speed, uSize.y);
        p.x += sin(uTime * 0.13 + s.z * 40.0) * mix(4.0, 1.5, uRain) - uTime * uRain * 2.5;
        p.x = mod(p.x, uSize.x);
        p.z += cos(uTime * 0.11 + s.x * 40.0) * 3.0 * (1.0 - uRain);
        vec4 mv = modelViewMatrix * vec4(p + uMin, 1.0);
        gl_Position = projectionMatrix * mv;
        float size = mix(2.2, 3.4, uRain) * (0.5 + s.z);
        gl_PointSize = clamp(size * uPixelRatio * 40.0 / -mv.z, 1.0, 18.0);
        vFade = smoothstep(2.0, 8.0, -mv.z) * (1.0 - smoothstep(60.0, 110.0, -mv.z));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity, uRain;
      varying float vFade;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        // Dust: a soft dot. Rain: a thin vertical streak.
        float dust = smoothstep(0.5, 0.0, length(c));
        float rain = smoothstep(0.08, 0.0, abs(c.x)) * (1.0 - abs(c.y) * 2.0);
        float a = mix(dust, rain, uRain) * uOpacity * vFade;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uColor * a, a);
        ${OUTPUT}
      }
    `,
  });
  const points = new Points(geometry, material);
  points.name = 'particles';
  points.frustumCulled = false; // positions move in the shader
  points.matrixAutoUpdate = false;
  ctx.root.add(points);

  const u = material.uniforms;
  const setTier = (tier: TierConfig) => {
    geometry.setDrawRange(0, Math.round(MAX_PARTICLES * tier.particles));
    u.uPixelRatio!.value = Math.min(window.devicePixelRatio || 1, tier.maxDpr);
  };
  const applyTheme = (t: SceneTheme) => {
    u.uColor!.value.set(t.particles.color);
    u.uOpacity!.value = t.particles.opacity;
    u.uRain!.value = t.particles.rain;
  };
  setTier(ctx.tier);
  applyTheme(ctx.theme);
  return {
    setTier,
    applyTheme,
    update(_dt, t) {
      // Reduced motion: particles stay put (no drifting motion on screen).
      if (!ctx.reducedMotion) u.uTime!.value = t;
    },
  };
}
