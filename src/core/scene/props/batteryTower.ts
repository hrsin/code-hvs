/**
 * The battery-cell skyscraper (Brief §4 → BMS role): a facade of stacked cell modules, each a
 * vertical bar showing its state of charge. Idle, the pack sits part-charged with a slow
 * shimmer; hover "charges" it, a fill wave rising up the tower. One procedural shader.
 */
import {
  BoxGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
} from 'three';
import { markBloom } from '../postfx';
import type { SceneTheme } from '../types';
import { NOISE, OUTPUT } from '../world/glsl';
import { ANCHORS, RESERVED, STREET_Y } from '../world/layout';
import type { WorldContext, WorldPart } from '../world/types';
import { sceneObject } from './registry';

const HEIGHT = 92;
const IDLE_CHARGE = 0.45;

export function createBatteryTower(ctx: WorldContext): WorldPart {
  const fp = RESERVED.find((r) => r.id === 'battery-tower')!;
  const w = fp.hw * 1.3;
  const d = fp.hd * 1.3;
  const uniforms = {
    ...UniformsUtils.clone(UniformsLib.fog),
    uShell: { value: new Color() },
    uLow: { value: new Color() },
    uHigh: { value: new Color() },
    uCap: { value: new Color() },
    uCharge: { value: IDLE_CHARGE },
    uTime: { value: 0 },
  };
  const mat = new ShaderMaterial({
    name: 'battery-facade',
    fog: true,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec3 vNormalW;
      varying float vDist;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 mv = viewMatrix * wp;
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uShell, uLow, uHigh, uCap;
      uniform float uCharge, uTime;
      uniform vec3 fogColor;
      uniform float fogDensity;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      varying float vDist;
      ${NOISE}
      void main() {
        vec3 n = normalize(vNormalW);
        vec3 col = uShell * (0.5 + 0.5 * max(n.y, 0.0));
        if (n.y < 0.5) {
          float side = dot(n, vec3(3.0, 0.0, 7.0));
          vec2 f = abs(n.x) > 0.5 ? vec2(vWorld.z, vWorld.y) : vec2(vWorld.x, vWorld.y);
          // Modules: 1.6 m wide, 5 m tall cells with a gap and a terminal cap on top.
          vec2 g = f / vec2(1.6, 5.0);
          vec2 cell = floor(g);
          vec2 l = fract(g);
          float inCell = step(0.28, l.x) * step(l.x, 0.72) * step(0.08, l.y) * step(l.y, 0.86);
          float cap = step(0.36, l.x) * step(l.x, 0.64) * step(0.88, l.y) * step(l.y, 0.95);
          // Charge level per cell: a wave up the tower, jittered per cell, breathing slowly.
          float y01 = clamp((vWorld.y - ${STREET_Y.toFixed(1)}) / ${HEIGHT.toFixed(1)}, 0.0, 1.0);
          float jitter = hash21(cell + side) * 0.25 - 0.12;
          float level = clamp(uCharge * 1.5 - y01 * 0.5 + jitter + 0.03 * sin(uTime * 0.8 + cell.x), 0.0, 1.0);
          float fill = step(l.y, 0.08 + level * 0.78);
          vec3 lit = mix(uLow, uHigh, level);
          col = mix(col, uShell * 0.35, inCell);
          col += lit * inCell * fill * 0.9;
          col = mix(col, uCap, cap);
          col *= mix(0.35, 1.0, smoothstep(${STREET_Y.toFixed(1)}, ${(STREET_Y + 30).toFixed(1)}, vWorld.y));
        }
        gl_FragColor = vec4(col, 1.0);
        ${OUTPUT}
        float fd = fogDensity * fogDensity * 0.8;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 1.0 - exp(-fd * vDist * vDist));
      }
    `,
  });
  const tower = new Mesh(new BoxGeometry(w, HEIGHT, d).translate(0, HEIGHT / 2, 0), mat);
  tower.name = 'battery-tower';
  tower.position.set(...ANCHORS.batteryTower);
  // Positive-terminal crown: a raised block with a glowing band.
  const crownMat = new MeshBasicMaterial({ toneMapped: false });
  const crown = new Mesh(new BoxGeometry(w * 0.4, 2.4, d * 0.4), mat);
  crown.position.y = HEIGHT + 1.2;
  const band = new Mesh(new BoxGeometry(w + 0.4, 0.5, d + 0.4), crownMat);
  band.position.y = HEIGHT;
  tower.add(crown, band);
  tower.updateMatrixWorld();
  for (const m of [tower, crown, band]) m.matrixAutoUpdate = false;
  markBloom(tower);
  ctx.root.add(tower);

  let hovered = false;
  const info = sceneObject('battery-tower', ctx.data, ctx.flags);
  ctx.interaction.register(tower, { ...info, onHover: (on) => (hovered = on) });

  const applyTheme = (t: SceneTheme) => {
    uniforms.uShell.value.set(t.palette.iron).multiplyScalar(0.7);
    uniforms.uLow.value.set(t.palette.amber);
    uniforms.uHigh.value.set(t.palette.success);
    uniforms.uCap.value.set(t.palette.brass);
    crownMat.color.set(t.palette.amber).multiplyScalar(1.3);
  };
  applyTheme(ctx.theme);

  return {
    applyTheme,
    update(dt, t) {
      const target = hovered ? 1 : IDLE_CHARGE;
      // Charging is slower than draining, so the fill visibly climbs.
      const rate = hovered ? 1.2 : 2;
      const c = uniforms.uCharge.value;
      uniforms.uCharge.value = c + (target - c) * Math.min(1, dt * rate);
      if (ctx.reducedMotion) uniforms.uCharge.value = target;
      else uniforms.uTime.value = t;
    },
  };
}
