/**
 * Hover rim glow (Brief §7.4): when the pointer is on a registered object, each of its plain
 * meshes gets a fresnel shell, the same geometry pushed out a little along its normals, drawn
 * additively and marked for bloom, so the silhouette lights up in the theme's primary colour.
 * Shells share one material and the mesh's own geometry (nothing is cloned), live only while
 * hovered, and fade in and out. Instanced meshes, points and invisible hit proxies are skipped.
 */
import {
  AdditiveBlending,
  Color,
  FrontSide,
  InstancedMesh,
  Mesh,
  ShaderMaterial,
  type Material,
  type Object3D,
} from 'three';
import { markBloom } from './postfx';
import type { SceneTheme } from './types';
import { OUTPUT } from './world/glsl';

/** More shells than this (very detailed props) would cost too many draws for a hover cue. */
export const MAX_SHELLS = 48;
const FADE_PER_S = 8;

export interface HoverGlow {
  /** One object, several (DOM highlights, shells share the MAX_SHELLS budget) or none. */
  setTarget(target: Object3D | readonly Object3D[] | null): void;
  update(dt: number): void;
  applyTheme(theme: SceneTheme): void;
  readonly shellCount: number;
  dispose(): void;
}

/** The meshes of `root` that should get a shell (exported for tests). */
export function glowMeshes(root: Object3D, budget = MAX_SHELLS): Mesh[] {
  const out: Mesh[] = [];
  root.traverse((o) => {
    if (out.length >= budget) return;
    if (!(o instanceof Mesh) || o instanceof InstancedMesh || o.userData.hoverShell) return;
    const m = o.material as Material | Material[];
    if (Array.isArray(m) || !m.visible) return;
    out.push(o);
  });
  return out;
}

export function createHoverGlow(theme: SceneTheme, reducedMotion = false): HoverGlow {
  const uniforms = {
    uColor: { value: new Color() },
    uStrength: { value: 0 },
    uWidth: { value: 0 },
  };
  const material = new ShaderMaterial({
    name: 'hover-rim',
    transparent: true,
    depthWrite: false,
    side: FrontSide,
    blending: AdditiveBlending,
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uWidth;
      varying vec3 vN;
      varying vec3 vView;
      void main() {
        // Push out along the normal, in view space so the rim is the same width on any scale.
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        mv.xyz += vN * uWidth * max(-mv.z, 1.0);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec3 vN;
      varying vec3 vView;
      void main() {
        float rim = pow(1.0 - clamp(dot(normalize(vN), vView), 0.0, 1.0), 5.0);
        gl_FragColor = vec4(uColor * rim * uStrength, 1.0);
        ${OUTPUT}
      }
    `,
  });
  uniforms.uWidth.value = 0.004;

  let shells: Mesh[] = [];
  let targets: readonly Object3D[] = [];
  let level = 0;

  const clear = () => {
    for (const s of shells) s.removeFromParent();
    shells = [];
  };
  const build = (roots: readonly Object3D[]) => {
    const meshes: Mesh[] = [];
    for (const root of roots) meshes.push(...glowMeshes(root, MAX_SHELLS - meshes.length));
    shells = meshes.map((mesh) => {
      const shell = new Mesh(mesh.geometry, material);
      shell.userData.hoverShell = true;
      shell.raycast = () => {}; // never a hit target itself
      shell.renderOrder = 10;
      mesh.add(shell);
      markBloom(shell);
      return shell;
    });
  };

  const applyTheme = (t: SceneTheme) => {
    uniforms.uColor.value.set(t.palette.primary).multiplyScalar(0.7);
  };
  applyTheme(theme);

  return {
    applyTheme,
    setTarget(next) {
      const list = next === null ? [] : Array.isArray(next) ? next : [next as Object3D];
      if (list.length === targets.length && list.every((o, i) => o === targets[i])) return;
      targets = [...list];
      // Leaving keeps the old shells until they have faded; a new target swaps them at once.
      if (targets.length) {
        clear();
        build(targets);
        if (level > 0.5) level = 0.5;
      }
      if (reducedMotion) level = targets.length ? 1 : 0;
    },
    update(dt) {
      const goal = targets.length ? 1 : 0;
      if (!reducedMotion) {
        const step = Math.min(Math.abs(goal - level), dt * FADE_PER_S);
        level += Math.sign(goal - level) * step;
      }
      uniforms.uStrength.value = level;
      if (!targets.length && level <= 0 && shells.length) clear();
    },
    /** Live shell count (tests, renderer stats). */
    get shellCount() {
      return shells.length;
    },
    dispose() {
      clear();
      targets = [];
      material.dispose();
    },
  };
}
