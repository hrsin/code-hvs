/**
 * Ambient flying vehicles (Brief §4, not interactive): small craft on elliptical traffic lanes
 * through the skyline, each dragging a tapered light trail. Two instanced draws (hulls, trails);
 * the tier sets how many fly. Reduced motion parks them in place.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  ConeGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { createRng, range } from '@core/utils/random';
import { markBloom } from '../postfx';
import type { TierConfig } from '../quality';
import type { SceneTheme } from '../types';
import { OUTPUT } from '../world/glsl';
import type { WorldContext, WorldPart } from '../world/types';

export const MAX_FLYERS = 64;
const TRAIL = 14;

interface Lane {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  y: number;
  /** Radians per second (sign = direction). */
  w: number;
  phase: number;
  warm: boolean;
}

/** Deterministic lanes, kept clear of the deck (min radius) and above the street. */
export function flyerLanes(n = MAX_FLYERS, seed = 0xf1e5): Lane[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => {
    const rx = range(rng, 90, 420);
    const cz = range(rng, -320, -200);
    return {
      cx: range(rng, -60, 60),
      cz,
      rx,
      // The near side of the ellipse stays at least 60 m in front of the deck.
      rz: Math.min(rx * range(rng, 0.45, 0.8), -cz - 60),
      y: range(rng, 12, 110),
      w: ((rng() < 0.5 ? -1 : 1) * range(rng, 14, 30)) / rx,
      phase: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.4,
    };
  });
}

export function createFlyers(ctx: WorldContext): WorldPart {
  const lanes = flyerLanes();
  const hullMat = new MeshBasicMaterial({ toneMapped: false });
  const hulls = new InstancedMesh(new BoxGeometry(2.2, 0.5, 1), hullMat, MAX_FLYERS);
  const trailUniforms = { uWarm: { value: new Color() }, uCool: { value: new Color() } };
  // Cone along +x, apex at the tail; vertex x gives the fade.
  const trailGeo = new ConeGeometry(0.35, TRAIL, 6, 1, true)
    .rotateZ(Math.PI / 2)
    .translate(-TRAIL / 2 - 1, 0, 0);
  const trails = new InstancedMesh(
    trailGeo,
    new ShaderMaterial({
      name: 'flyer-trails',
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: trailUniforms,
      vertexShader: /* glsl */ `
        varying float vFade;
        varying vec3 vTint;
        void main() {
          vFade = clamp(1.0 + (position.x + 1.0) / ${TRAIL.toFixed(1)}, 0.0, 1.0);
          vTint = instanceColor;
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vFade;
        varying vec3 vTint;
        void main() {
          gl_FragColor = vec4(vTint * vFade * vFade * 0.9, 1.0);
          ${OUTPUT}
        }
      `,
    }),
    MAX_FLYERS,
  );
  for (const m of [hulls, trails]) {
    m.frustumCulled = false;
    markBloom(m);
  }
  ctx.root.add(hulls, trails);

  const mat = new Matrix4();
  const q = new Quaternion();
  const p = new Vector3();
  const dir = new Vector3();
  const one = new Vector3(1, 1, 1);
  const X = new Vector3(1, 0, 0);
  const place = (t: number) => {
    lanes.forEach((l, i) => {
      const a = l.phase + l.w * t;
      p.set(l.cx + Math.cos(a) * l.rx, l.y, l.cz + Math.sin(a) * l.rz);
      dir
        .set(-Math.sin(a) * l.rx, 0, Math.cos(a) * l.rz)
        .multiplyScalar(Math.sign(l.w))
        .normalize();
      mat.compose(p, q.setFromUnitVectors(X, dir), one);
      hulls.setMatrixAt(i, mat);
      trails.setMatrixAt(i, mat);
    });
    hulls.instanceMatrix.needsUpdate = true;
    trails.instanceMatrix.needsUpdate = true;
  };

  const applyTheme = (t: SceneTheme) => {
    const warm = new Color(t.palette.amber).multiplyScalar(2);
    const cool = new Color(t.palette.primary).multiplyScalar(2);
    lanes.forEach((l, i) => {
      hulls.setColorAt(i, l.warm ? warm : cool);
      trails.setColorAt(i, l.warm ? warm : cool);
    });
    hulls.instanceColor!.needsUpdate = true;
    trails.instanceColor!.needsUpdate = true;
  };
  const setTier = (tier: TierConfig) => {
    const n = tier.staticSkyline ? 16 : tier.lensing ? MAX_FLYERS : 36;
    hulls.count = n;
    trails.count = n;
  };
  applyTheme(ctx.theme);
  setTier(ctx.tier);
  place(0);

  return {
    applyTheme,
    setTier,
    update(_dt, t) {
      if (!ctx.reducedMotion) place(t);
    },
  };
}
