/**
 * LiDAR unit on the front rail plus its point cloud (Brief §4 → driverless perception).
 * Returns are precomputed once: rays from the sensor into a forward cone, hitting the street
 * plane or the near building faces. A shader sweeps a bright scan line across them by azimuth
 * and leaves a decaying trail; hover brightens the whole cloud. The draw range is the tier's
 * share of a shuffled buffer, so lower tiers get a sparser but evenly spread cloud.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Points,
  ShaderMaterial,
  SphereGeometry,
  UniformsLib,
  UniformsUtils,
} from 'three';
import { createRng, range } from '@core/utils/random';
import { markBloom } from '../postfx';
import type { TierConfig } from '../quality';
import type { SceneTheme } from '../types';
import { OUTPUT } from '../world/glsl';
import { ANCHORS, STREET_Y } from '../world/layout';
import type { Building } from '../world/skylineLayout';
import { mergeStatic } from '../world/mergeStatic';
import type { WorldContext, WorldPart } from '../world/types';
import { sceneObject } from './registry';

export const LIDAR_POINTS = 9000;
/** Forward cone (radians either side of −z). */
const HALF_FOV = 1.2;
const MAX_RANGE = 320;

/** Sensor-relative returns: position + azimuth (−1…1 across the cone). Exported for tests. */
export function lidarReturns(origin: readonly number[], buildings: readonly Building[], n: number) {
  const rng = createRng(0x11da2);
  const [ox, oy, oz] = origin as [number, number, number];
  const pos = new Float32Array(n * 3);
  const az = new Float32Array(n);
  const near = buildings.filter((b) => Math.hypot(b.x - ox, b.z - oz) < MAX_RANGE);
  let i = 0;
  let guard = 0;
  while (i < n && guard++ < n * 8) {
    const a = range(rng, -HALF_FOV, HALF_FOV);
    const dx = Math.sin(a);
    const dz = -Math.cos(a);
    // Elevation: mostly down onto the street, some level or up across the facades.
    const dy = Math.tan(range(rng, -0.45, 0.12));
    let t = dy < 0 ? (STREET_Y - oy) / dy : Infinity;
    // First facade the ray crosses (slab test on the building footprint, then height).
    for (const b of near) {
      const tx1 = (b.x - b.w / 2 - ox) / dx;
      const tx2 = (b.x + b.w / 2 - ox) / dx;
      const tz1 = (b.z - b.d / 2 - oz) / dz;
      const tz2 = (b.z + b.d / 2 - oz) / dz;
      const tin = Math.max(Math.min(tx1, tx2), Math.min(tz1, tz2));
      const tout = Math.min(Math.max(tx1, tx2), Math.max(tz1, tz2));
      if (tin > 2 && tin < tout && tin < t && oy + dy * tin < STREET_Y + b.h) t = tin;
    }
    if (!(t < MAX_RANGE)) continue; // no return
    pos.set([ox + dx * t, oy + dy * t, oz + dz * t], i * 3);
    az[i] = a / HALF_FOV;
    i++;
  }
  return { pos, az, count: i };
}

export function createLidar(ctx: WorldContext, buildings: readonly Building[]): WorldPart {
  const unit = new Group();
  unit.name = 'lidar-scanner';
  unit.position.set(...ANCHORS.lidar);
  const shell = new MeshStandardMaterial({ roughness: 0.4, metalness: 0.6 });
  const band = new MeshBasicMaterial({ toneMapped: false });
  const mount = new Mesh(new CylinderGeometry(0.05, 0.07, 0.3, 10), shell);
  mount.position.y = -0.15;
  const head = new Group();
  const puck = new Mesh(new CylinderGeometry(0.17, 0.17, 0.22, 24), shell);
  const optic = new Mesh(new CylinderGeometry(0.172, 0.172, 0.06, 24), band);
  const cap = new Mesh(new SphereGeometry(0.17, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), shell);
  cap.position.y = 0.11;
  head.add(puck, optic, cap);
  head.position.y = 0.11;
  markBloom(optic);
  // Generous invisible hit target: the puck alone is a few pixels from most waypoints.
  const hit = new Mesh(new SphereGeometry(0.6, 8, 6), new MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.1;
  unit.add(mount, head, hit);
  mergeStatic(head);

  const origin = [ANCHORS.lidar[0], ANCHORS.lidar[1] + 0.2, ANCHORS.lidar[2]];
  const { pos, az, count } = lidarReturns(origin, buildings, LIDAR_POINTS);
  // Shuffle so any draw-range prefix is an even sample.
  const rng = createRng(0x5c4);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    for (let k = 0; k < 3; k++)
      [pos[i * 3 + k], pos[j * 3 + k]] = [pos[j * 3 + k]!, pos[i * 3 + k]!];
    [az[i], az[j]] = [az[j]!, az[i]!];
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('aAz', new BufferAttribute(az, 1));
  geo.computeBoundingSphere();
  const uniforms = {
    ...UniformsUtils.clone(UniformsLib.fog),
    uSweep: { value: 0 },
    uBoost: { value: 0 },
    uNear: { value: new Color() },
    uFar: { value: new Color() },
    uPixel: { value: 1 },
  };
  const mat = new ShaderMaterial({
    name: 'lidar-cloud',
    fog: true,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms,
    vertexShader: /* glsl */ `
      attribute float aAz;
      uniform float uSweep, uBoost, uPixel;
      varying float vGlow;
      varying float vH;
      varying float vDist;
      void main() {
        // Trail: brightest on the scan line, decaying behind it (sweep runs −1 → 1, wraps).
        float behind = fract((uSweep - aAz) * 0.5);
        vGlow = exp(-behind * 5.0) * 1.6 + 0.16 + uBoost * 0.6;
        vH = clamp((position.y - ${STREET_Y.toFixed(1)}) / 60.0, 0.0, 1.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vDist = -mv.z;
        gl_PointSize = clamp(uPixel * (2.0 + uBoost) * 160.0 / vDist, 1.5 * uPixel, 5.0 * uPixel);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uNear, uFar;
      uniform vec3 fogColor;
      uniform float fogDensity;
      varying float vGlow;
      varying float vH;
      varying float vDist;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        if (dot(c, c) > 0.25) discard;
        float fog = exp(-fogDensity * fogDensity * 0.5 * vDist * vDist);
        gl_FragColor = vec4(mix(uNear, uFar, vH) * vGlow * fog, 1.0);
        ${OUTPUT}
      }
    `,
  });
  const cloud = new Points(geo, mat);
  cloud.name = 'lidar-cloud';
  cloud.frustumCulled = false;
  cloud.matrixAutoUpdate = false;
  markBloom(cloud);
  ctx.root.add(unit, cloud);

  let hovered = false;
  const info = sceneObject('lidar-scanner', ctx.data, ctx.flags);
  ctx.interaction.register(unit, { ...info, onHover: (on) => (hovered = on) });

  const applyTheme = (t: SceneTheme) => {
    shell.color.set(t.palette.iron);
    band.color.set(t.palette.success).multiplyScalar(2);
    uniforms.uNear.value.set(t.palette.success);
    uniforms.uFar.value.set(t.palette.primary);
  };
  const setTier = (tier: TierConfig) => {
    const share = tier.staticSkyline ? 0.35 : tier.lensing ? 1 : 0.65;
    geo.setDrawRange(0, Math.floor(count * share));
    uniforms.uPixel.value = Math.min(2, globalThis.devicePixelRatio || 1);
  };
  applyTheme(ctx.theme);
  setTier(ctx.tier);
  // Reduced motion: a still frame with the scan line mid-cone.
  if (ctx.reducedMotion) uniforms.uSweep.value = 0.2;

  return {
    applyTheme,
    setTier,
    update(dt) {
      const b = uniforms.uBoost.value;
      uniforms.uBoost.value = b + ((hovered ? 1 : 0) - b) * Math.min(1, dt * 6);
      if (ctx.reducedMotion) return;
      head.rotation.y += dt * 6;
      uniforms.uSweep.value = ((uniforms.uSweep.value + 1 + dt * 0.5) % 2) - 1;
    },
  };
}
