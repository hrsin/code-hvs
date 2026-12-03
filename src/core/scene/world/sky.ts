/**
 * Gradient sky dome: zenith → horizon, a glowing amber horizon band, and twinkling stars from a
 * hashed direction grid (no texture). Drawn first, never fogged, never writes depth.
 */
import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry } from 'three';
import type { SceneTheme } from '../types';
import { NOISE, OUTPUT } from './glsl';
import type { WorldContext, WorldPart } from './types';

export const SKY_RADIUS = 1500;

export function createSky(ctx: WorldContext): WorldPart {
  const material = new ShaderMaterial({
    name: 'sky',
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new Color() },
      uHorizon: { value: new Color() },
      uBand: { value: new Color() },
      uBandWidth: { value: 0.1 },
      uStars: { value: 0.5 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww; // on the far plane
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith, uHorizon, uBand;
      uniform float uBandWidth, uStars, uTime;
      varying vec3 vDir;
      ${NOISE}
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uHorizon, uZenith, smoothstep(0.0, 0.55, h));
        // Horizon glow: strongest just above the horizon, a little stronger towards -z (the city).
        float band = exp(-max(h + 0.02, 0.0) / max(uBandWidth, 1e-3)) * smoothstep(-0.25, 0.0, h);
        band *= 0.75 + 0.25 * smoothstep(0.2, -0.9, d.z);
        col += uBand * band;
        // Stars: one candidate per grid cell of the direction; twinkle by hash phase.
        vec3 cell = floor(d * 320.0);
        float r = hash31(cell);
        float star = step(0.9965, r) * smoothstep(0.08, 0.35, h);
        star *= 0.55 + 0.45 * sin(uTime * (1.0 + r * 3.0) + r * 60.0);
        col += vec3(star * uStars);
        if (h < 0.0) col = mix(col, uHorizon * 0.6, smoothstep(0.0, -0.3, h));
        gl_FragColor = vec4(col, 1.0);
        ${OUTPUT}
      }
    `,
  });
  const dome = new Mesh(new SphereGeometry(SKY_RADIUS, 48, 24), material);
  dome.name = 'sky';
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  dome.matrixAutoUpdate = false;
  ctx.root.add(dome);

  const u = material.uniforms;
  const applyTheme = (t: SceneTheme) => {
    u.uZenith!.value.set(t.sky.zenith);
    u.uHorizon!.value.set(t.sky.horizon);
    u.uBand!.value.set(t.sky.band);
    u.uBandWidth!.value = t.sky.bandWidth;
    u.uStars!.value = t.sky.stars;
  };
  applyTheme(ctx.theme);
  return {
    applyTheme,
    update(_dt, t) {
      // The dome follows the camera so it never clips the far plane.
      dome.position.copy(ctx.camera.position);
      dome.updateMatrix();
      u.uTime!.value = t;
    },
  };
}
