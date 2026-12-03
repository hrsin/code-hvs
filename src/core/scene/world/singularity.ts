/**
 * The ringed singularity low in the sky (Brief §4, an original take on a lensed black hole):
 * a black event-horizon sphere, a tilted animated accretion disk, and a camera-facing photon
 * ring + halo that suggest the lensed far side of the disk. Screen-space lensing is done by the
 * final post pass (high tier) from the state `lens()` reports.
 */
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { sceneObject } from '../props/registry';
import { markBloom } from '../postfx';
import type { SceneTheme } from '../types';
import { NOISE, OUTPUT } from './glsl';
import type { LensState, WorldContext, WorldPart } from './types';

export const SINGULARITY_POSITION = new Vector3(230, 250, -1100);
const R = 45;

export interface Singularity extends WorldPart {
  group: Group;
  /** Screen-space lens for the post pass, or null when behind the camera. */
  lens(aspect: number): LensState | null;
  /** Hover ripple 0–1 (T7). */
  setExcite(v: number): void;
}

const diskShader = (outer: number) => ({
  vertexShader: /* glsl */ `
    varying vec2 vP;
    void main() { vP = position.xy / ${outer.toFixed(1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uDisk, uCore;
    uniform float uGlow, uTime, uInner, uExcite;
    varying vec2 vP;
    ${NOISE}
    void main() {
      float r = length(vP);
      float a = atan(vP.y, vP.x);
      float t = (r - uInner) / (1.0 - uInner); // 0 at the inner edge, 1 at the outer
      if (t < 0.0 || t > 1.0) discard;
      // Spiral streaks: noise along (angle, log radius) scrolled faster near the centre.
      float swirl = vnoise(vec2(a * 5.0 + uTime * (0.9 / (r + 0.2)), log(r) * 14.0));
      swirl = 0.55 + 0.45 * swirl + 0.25 * vnoise(vec2(a * 17.0 - uTime * 1.3, r * 40.0));
      float edge = smoothstep(0.0, 0.06, t) * pow(1.0 - t, 1.6);
      float doppler = 0.75 + 0.45 * cos(a - 0.6); // one side approaching: brighter
      vec3 col = mix(uCore, uDisk, smoothstep(0.0, 0.55, t));
      float i = edge * swirl * doppler * uGlow * (1.0 + uExcite * 0.6);
      gl_FragColor = vec4(col * i, 1.0);
      ${OUTPUT}
    }
  `,
});

export function createSingularity(ctx: WorldContext): Singularity {
  const group = new Group();
  group.name = 'singularity';
  group.position.copy(SINGULARITY_POSITION);

  const horizon = new Mesh(
    new SphereGeometry(R, 48, 24),
    new MeshBasicMaterial({ color: 0x000000, fog: false }),
  );
  horizon.renderOrder = -5;

  const outer = R * 3.8;
  const inner = (R * 1.35) / outer;
  const uniforms = {
    uDisk: { value: new Color() },
    uCore: { value: new Color() },
    uGlow: { value: 2 },
    uTime: { value: 0 },
    uInner: { value: inner },
    uExcite: { value: 0 },
  };
  const additive = {
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
    fog: false,
  } as const;
  const disk = new Mesh(
    new RingGeometry(R * 1.35, outer, 160, 1),
    new ShaderMaterial({ name: 'accretion-disk', uniforms, ...additive, ...diskShader(outer) }),
  );
  disk.rotation.set(-Math.PI / 2 + 0.2, 0, 0.18);
  disk.renderOrder = -4;

  // Photon ring + soft halo: a camera-facing card, so the "lensed" glow wraps the sphere.
  const halo = new Mesh(
    new PlaneGeometry(R * 5, R * 5),
    new ShaderMaterial({
      name: 'singularity-halo',
      uniforms,
      ...additive,
      vertexShader: /* glsl */ `
        varying vec2 vP;
        void main() { vP = position.xy / ${(R * 2.5).toFixed(1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uDisk, uCore;
        uniform float uGlow, uTime, uExcite;
        varying vec2 vP;
        void main() {
          float r = length(vP) * 2.5; // in horizon radii
          float ring = exp(-pow((r - 1.08) * 14.0, 2.0)) * (1.0 + 0.4 * uExcite);
          float arc = exp(-pow((r - 1.45) * 4.0, 2.0)) * smoothstep(-0.2, 0.9, vP.y / max(length(vP), 1e-3)) * 0.55;
          float halo = exp(-max(r - 1.0, 0.0) * 1.6) * 0.18 * step(1.0, r);
          float ripple = uExcite * 0.25 * sin(r * 18.0 - uTime * 6.0) * exp(-abs(r - 1.6) * 2.0);
          vec3 col = uCore * ring + mix(uCore, uDisk, 0.6) * arc + uDisk * (halo + max(ripple, 0.0));
          gl_FragColor = vec4(col * uGlow * 0.4, 1.0);
          ${OUTPUT}
        }
      `,
    }),
  );
  halo.renderOrder = -6;
  group.add(halo, horizon, disk);
  markBloom(disk);
  markBloom(halo);
  ctx.root.add(group);

  const tmp = new Vector3();
  const edge = new Vector3();
  let excite = 0;
  let exciteTarget = 0;

  const applyTheme = (t: SceneTheme) => {
    uniforms.uDisk.value.set(t.singularity.disk);
    uniforms.uCore.value.set(t.singularity.core);
    uniforms.uGlow.value = t.singularity.glow;
    group.scale.setScalar(t.singularity.scale);
  };
  applyTheme(ctx.theme);
  // Only the horizon sphere is the hit target: the halo card is far wider than the object.
  ctx.interaction.register(horizon, {
    ...sceneObject('singularity', ctx.data, ctx.flags),
    onHover: (on) => (exciteTarget = on ? 1 : 0),
  });

  return {
    group,
    applyTheme,
    setExcite(v) {
      exciteTarget = v;
    },
    update(dt, t) {
      uniforms.uTime.value = t;
      excite += (exciteTarget - excite) * Math.min(1, dt * 4);
      uniforms.uExcite.value = excite;
      halo.quaternion.copy(ctx.camera.quaternion);
    },
    lens(aspect) {
      const cam = ctx.camera;
      tmp.copy(group.position).project(cam);
      if (tmp.z > 1) return null; // behind the camera
      // A point one horizon radius to the camera's right, to measure the on-screen radius.
      edge
        .set(1, 0, 0)
        .applyQuaternion(cam.quaternion)
        .multiplyScalar(R * group.scale.x);
      edge.add(group.position).project(cam);
      const radius = Math.abs(edge.x - tmp.x) * 0.5 * aspect; // in screen-height units
      return {
        x: tmp.x * 0.5 + 0.5,
        y: tmp.y * 0.5 + 0.5,
        radius,
        strength: 1 + excite * 0.8,
      };
    },
  };
}
