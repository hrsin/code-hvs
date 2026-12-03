/**
 * The box skyline (Brief §7.3): one InstancedMesh per depth layer sharing a unit box and the
 * city shader, plus neon trim strips on the near layer (one more instanced draw). Matrices are
 * written once and frozen (`matrixAutoUpdate = false`).
 */
import {
  BoxGeometry,
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three';
import type { TierConfig } from '../quality';
import { markBloom } from '../postfx';
import type { SceneTheme } from '../types';
import { applyCityTheme, createCityMaterial, createCityUniforms } from './cityMaterial';
import { STREET_Y } from './layout';
import { generateSkyline, type Building } from './skylineLayout';
import type { WorldContext, WorldPart } from './types';

/** Per-layer shader tweaks: far layers thin the fog so silhouettes and windows still read. */
const LAYER_LOOK = [
  { fogScale: 1.6, hazeMix: 0.4 },
  { fogScale: 1.2, hazeMix: 0.6 },
  { fogScale: 0.55, hazeMix: 0.85 },
] as const;

const TRIM = 0.35; // trim strip thickness (m)
const TRIM_GLOW = 2.2;

export interface Skyline extends WorldPart {
  /** Shared city uniforms (spires and the horizon reuse them). */
  uniforms: ReturnType<typeof createCityUniforms>;
  buildings: Building[][];
}

export function createSkyline(ctx: WorldContext): Skyline {
  const uniforms = createCityUniforms();
  const buildings = generateSkyline();
  const box = new BoxGeometry(1, 1, 1);
  box.translate(0, 0.5, 0); // base at y = 0
  const m = new Matrix4();
  const q = new Quaternion();
  const p = new Vector3();
  const s = new Vector3();

  buildings.forEach((layer, li) => {
    // Each layer needs its own geometry for its instanced attributes (a 24-vertex box).
    const geo = box.clone();
    const mesh = new InstancedMesh(geo, createCityMaterial(uniforms, LAYER_LOOK[li]), layer.length);
    mesh.name = `skyline-${li}`;
    const seed = new Float32Array(layer.length);
    const lit = new Float32Array(layer.length);
    layer.forEach((b, i) => {
      mesh.setMatrixAt(i, m.compose(p.set(b.x, STREET_Y, b.z), q, s.set(b.w, b.h, b.d)));
      seed[i] = b.seed;
      lit[i] = b.lit;
    });
    mesh.instanceMatrix.needsUpdate = true;
    geo.setAttribute('aSeed', new InstancedBufferAttribute(seed, 1));
    geo.setAttribute('aLit', new InstancedBufferAttribute(lit, 1));
    mesh.computeBoundingSphere();
    mesh.matrixAutoUpdate = false;
    markBloom(mesh); // windows glow; dark walls add almost nothing to the bloom
    ctx.root.add(mesh);
  });
  box.dispose(); // only its clones are used

  // Neon trim: roof outline (4 strips) + one corner strip per trimmed near building.
  const trimmed = buildings[0]!.filter((b) => b.trim);
  const strips = trimmed.length * 5;
  const trimMesh = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    new MeshBasicMaterial({ color: 0xffffff, fog: true, toneMapped: false }),
    strips,
  );
  trimMesh.name = 'skyline-trim';
  let k = 0;
  const put = (x: number, y: number, z: number, sx: number, sy: number, sz: number) =>
    trimMesh.setMatrixAt(k++, m.compose(p.set(x, y, z), q, s.set(sx, sy, sz)));
  for (const b of trimmed) {
    const top = STREET_Y + b.h + TRIM / 2;
    const hw = b.w / 2;
    const hd = b.d / 2;
    put(b.x, top, b.z + hd, b.w + TRIM, TRIM, TRIM);
    put(b.x, top, b.z - hd, b.w + TRIM, TRIM, TRIM);
    put(b.x + hw, top, b.z, TRIM, TRIM, b.d);
    put(b.x - hw, top, b.z, TRIM, TRIM, b.d);
    // Corner strip facing the deck, running down a third of the building.
    const run = b.h / 3;
    const side = b.x > 0 ? -hw : hw;
    put(b.x + side, top - run / 2, b.z + hd, TRIM, run, TRIM);
  }
  trimMesh.instanceMatrix.needsUpdate = true;
  trimMesh.computeBoundingSphere();
  trimMesh.matrixAutoUpdate = false;
  markBloom(trimMesh);
  ctx.root.add(trimMesh);

  const c = new Color();
  const applyTheme = (t: SceneTheme) => {
    applyCityTheme(uniforms, t);
    trimmed.forEach((b, i) => {
      c.set(t.neon[Math.floor(b.seed * 4) % 4]!).multiplyScalar(TRIM_GLOW);
      for (let j = 0; j < 5; j++) trimMesh.setColorAt(i * 5 + j, c);
    });
    if (trimMesh.instanceColor) trimMesh.instanceColor.needsUpdate = true;
  };
  const setTier = (tier: TierConfig) => {
    uniforms.uAnimate.value = tier.staticSkyline || ctx.reducedMotion ? 0 : 1;
  };
  applyTheme(ctx.theme);
  setTier(ctx.tier);

  return {
    uniforms,
    buildings,
    applyTheme,
    setTier,
    update(_dt, t) {
      uniforms.uTime.value = t;
    },
  };
}
