/**
 * Volumetric-looking light shafts (Brief §7.3): open additive cones, one InstancedMesh draw.
 * Searchlights on the far skyline sweep slowly across the sky; a few shafts hang over the
 * street. Fade from apex to mouth, softer at the silhouette edges.
 */
import {
  AdditiveBlending,
  Color,
  ConeGeometry,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import type { SceneTheme } from '../types';
import { INSTANCED_POSITION, OUTPUT } from './glsl';
import type { WorldContext, WorldPart } from './types';

interface Cone {
  at: [number, number, number];
  /** Length and mouth radius. */
  len: number;
  radius: number;
  /** Base tilt from vertical (radians, around z then y). */
  tilt: number;
  yaw: number;
  /** Sweep speed (rad/s) and amplitude; 0 = static. */
  sweep: number;
  amp: number;
}

const CONES: readonly Cone[] = [
  { at: [-160, 60, -420], len: 520, radius: 26, tilt: 0.35, yaw: 0.4, sweep: 0.11, amp: 0.35 },
  { at: [120, 70, -520], len: 560, radius: 30, tilt: 0.3, yaw: -0.6, sweep: 0.08, amp: 0.4 },
  { at: [-40, 40, -640], len: 600, radius: 34, tilt: 0.12, yaw: 2.2, sweep: 0.05, amp: 0.25 },
  { at: [20, 30, -150], len: 140, radius: 9, tilt: Math.PI - 0.08, yaw: 0, sweep: 0, amp: 0 },
  { at: [-26, 18, -95], len: 120, radius: 7, tilt: Math.PI - 0.15, yaw: 0.8, sweep: 0, amp: 0 },
];

export function createLightCones(ctx: WorldContext): WorldPart {
  const geometry = new ConeGeometry(1, 1, 24, 1, true);
  geometry.rotateX(Math.PI); // apex down …
  geometry.translate(0, 0.5, 0); // … at the origin, mouth at y = 1
  const material = new ShaderMaterial({
    name: 'light-cones',
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    fog: false,
    uniforms: { uColor: { value: new Color() }, uIntensity: { value: 0.1 } },
    vertexShader: /* glsl */ `
      varying float vH;
      varying float vEdge;
      void main() {
        ${INSTANCED_POSITION}
        vH = position.y;
        vec4 mv = modelViewMatrix * localPosition;
        // Softer where the surface is seen edge-on (approximates a volume).
        vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vEdge = abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying float vH;
      varying float vEdge;
      void main() {
        float a = pow(1.0 - vH, 1.4) * smoothstep(0.0, 0.6, vEdge) * uIntensity;
        gl_FragColor = vec4(uColor * a, a);
        ${OUTPUT}
      }
    `,
  });
  const mesh = new InstancedMesh(geometry, material, CONES.length);
  mesh.name = 'light-cones';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  ctx.root.add(mesh);

  const m = new Matrix4();
  const q = new Quaternion();
  const s = new Vector3();
  const p = new Vector3();
  const yAxis = new Vector3(0, 1, 0);
  const zAxis = new Vector3(0, 0, 1);
  const qy = new Quaternion();
  const place = (t: number) => {
    CONES.forEach((c, i) => {
      const swing = c.sweep ? Math.sin(t * c.sweep + i * 1.7) * c.amp : 0;
      q.setFromAxisAngle(zAxis, c.tilt + swing * 0.5);
      qy.setFromAxisAngle(yAxis, c.yaw + swing);
      q.premultiply(qy);
      s.set(c.radius, c.len, c.radius);
      p.set(...c.at);
      mesh.setMatrixAt(i, m.compose(p, q, s));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  place(0);

  const applyTheme = (t: SceneTheme) => {
    material.uniforms.uColor!.value.set(t.lightCones.color);
    material.uniforms.uIntensity!.value = t.lightCones.intensity;
  };
  applyTheme(ctx.theme);
  return {
    applyTheme,
    update(_dt, t) {
      if (!ctx.reducedMotion) place(t);
    },
  };
}
