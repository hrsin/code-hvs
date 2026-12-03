/**
 * The PCB tower (Brief §4 → 6-layer ECU): a skyscraper whose facade is a circuit board.
 * Everything is procedural in one shader from world position: vertical bus lanes broken into
 * segments, horizontal stubs, vias and occasional chip packages, with signal pulses running up
 * the lanes. Hover speeds the pulses up (the phase is integrated on the CPU, so it never jumps).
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

const HEIGHT = 96;
const BASE_SPEED = 1;
const HOVER_SPEED = 4;

export function createPcbTower(ctx: WorldContext): WorldPart {
  const fp = RESERVED.find((r) => r.id === 'pcb-tower')!;
  const w = fp.hw * 1.3;
  const d = fp.hd * 1.3;
  const uniforms = {
    ...UniformsUtils.clone(UniformsLib.fog),
    uBoard: { value: new Color() },
    uCopper: { value: new Color() },
    uPulse: { value: new Color() },
    uChip: { value: new Color() },
    uPhase: { value: 0 },
    uBoost: { value: 0 },
  };
  const mat = new ShaderMaterial({
    name: 'pcb-facade',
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
      uniform vec3 uBoard, uCopper, uPulse, uChip;
      uniform float uPhase, uBoost;
      uniform vec3 fogColor;
      uniform float fogDensity;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      varying float vDist;
      ${NOISE}
      float line(float x, float w) { return 1.0 - smoothstep(w * 0.6, w, abs(x - 0.5)); }
      void main() {
        vec3 n = normalize(vNormalW);
        vec3 col = uBoard * (0.55 + 0.45 * max(n.y, 0.0));
        if (n.y < 0.5) {
          float side = dot(n, vec3(5.0, 0.0, 11.0));
          vec2 f = (abs(n.x) > 0.5 ? vec2(vWorld.z, vWorld.y) : vec2(vWorld.x, vWorld.y)) / 1.1;
          vec2 cell = floor(f);
          vec2 l = fract(f);
          // Vertical bus lanes, broken into segments of random length.
          float colH = hash21(vec2(cell.x, side));
          float seg = floor(f.y / (4.0 + colH * 8.0) + colH * 7.0);
          float vOn = step(hash21(vec2(cell.x + side, seg)), 0.6);
          float vTrace = vOn * line(l.x, 0.07);
          // Horizontal stubs joining neighbouring lanes.
          float hOn = step(hash21(vec2(cell.y * 1.3 + side, floor(f.x / 3.0))), 0.22);
          float hTrace = hOn * line(l.y, 0.06);
          // Vias at some cell centres.
          float via = step(hash21(cell + side * 3.0), 0.12) * (1.0 - smoothstep(0.1, 0.16, length(l - 0.5)));
          float copper = max(max(vTrace, hTrace), via);
          // Chip packages: 4 x 3 blocks with a pin rim.
          vec2 cf = f / vec2(4.0, 3.0);
          vec2 cl = fract(cf);
          float chip = step(hash21(floor(cf) + side * 7.0), 0.07);
          float body = chip * step(0.12, cl.x) * step(cl.x, 0.88) * step(0.15, cl.y) * step(cl.y, 0.85);
          float pins = chip * (1.0 - body) * step(0.06, cl.x) * step(cl.x, 0.94) * step(0.08, cl.y) * step(cl.y, 0.92)
                       * step(0.5, fract(f.x * 2.0));
          col = mix(col, uCopper, copper * (1.0 - body) * 0.85);
          col = mix(col, uCopper * 1.2, pins);
          col = mix(col, uChip, body);
          // Signal pulses travel up the active lanes at per-lane rates.
          float rate = 0.6 + colH * 1.2;
          float p = fract(f.y / 22.0 - uPhase * rate * 0.25 + colH * 13.0);
          float pulse = smoothstep(0.9, 1.0, p) * vTrace * (1.0 - body);
          col += uPulse * pulse * (2.2 + uBoost * 1.5);
          col += uCopper * copper * uBoost * 0.25;
          // Street gloom at the base, same as the skyline.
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
  tower.name = 'pcb-tower';
  tower.position.set(...ANCHORS.pcbTower);
  // A glowing crown edge so the roofline reads against the haze.
  const crownMat = new MeshBasicMaterial({ toneMapped: false });
  const crown = new Mesh(new BoxGeometry(w + 0.4, 0.5, d + 0.4), crownMat);
  crown.position.y = HEIGHT;
  tower.add(crown);
  tower.updateMatrixWorld();
  tower.matrixAutoUpdate = false;
  crown.matrixAutoUpdate = false;
  markBloom(tower);
  ctx.root.add(tower);

  let hovered = false;
  const info = sceneObject('pcb-tower', ctx.data, ctx.flags);
  ctx.interaction.register(tower, { ...info, onHover: (on) => (hovered = on) });

  const applyTheme = (t: SceneTheme) => {
    uniforms.uBoard.value.set(t.palette.iron).multiplyScalar(0.6);
    uniforms.uCopper.value.set(t.palette.brass).multiplyScalar(0.38);
    uniforms.uPulse.value.set(t.palette.success);
    uniforms.uChip.value.set(t.background);
    crownMat.color.set(t.palette.success).multiplyScalar(1.3);
  };
  applyTheme(ctx.theme);
  if (ctx.reducedMotion) uniforms.uPhase.value = 0.37;

  return {
    applyTheme,
    update(dt) {
      const b = uniforms.uBoost.value;
      uniforms.uBoost.value = b + ((hovered ? 1 : 0) - b) * Math.min(1, dt * 5);
      if (ctx.reducedMotion) return;
      uniforms.uPhase.value +=
        dt * (BASE_SPEED + (HOVER_SPEED - BASE_SPEED) * uniforms.uBoost.value);
    },
  };
}
