/**
 * Draw-call reduction for props built from many primitives (phase 06 T10): every plain mesh under
 * `root` that shares a material and render layers with others is baked into one merged mesh, in
 * `root`'s local space, with a frozen matrix. Subtrees in `skip` (parts that move on their own,
 * such as a monitor that scales on hover) are left alone. Raycasts still reach `root` through the
 * merged children, so interaction and the hover glow are unaffected.
 */
import {
  InstancedMesh,
  Matrix4,
  Mesh,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const KEEP = ['position', 'normal', 'uv'] as const;

function bake(geometry: BufferGeometry, matrix: Matrix4): BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  for (const name of Object.keys(g.attributes))
    if (!(KEEP as readonly string[]).includes(name)) g.deleteAttribute(name);
  g.clearGroups();
  return g.applyMatrix4(matrix);
}

/** Merge the static meshes of `root`; returns how many meshes were folded away. */
export function mergeStatic(root: Object3D, skip: readonly Object3D[] = []): number {
  root.updateMatrixWorld(true);
  const toLocal = new Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<string, Mesh[]>();
  const visit = (o: Object3D) => {
    if (skip.includes(o)) return;
    if (o instanceof Mesh && !(o instanceof InstancedMesh) && !Array.isArray(o.material)) {
      const m = o.material as Material;
      const attrs = Object.keys(o.geometry.attributes);
      if (m.visible && KEEP.every((k) => attrs.includes(k))) {
        const key = `${m.uuid}:${o.layers.mask}`;
        buckets.set(key, [...(buckets.get(key) ?? []), o]);
      }
    }
    for (const c of o.children) visit(c);
  };
  for (const c of root.children) visit(c);

  const removed = new Set<BufferGeometry>();
  let folded = 0;
  for (const meshes of buckets.values()) {
    if (meshes.length < 2) continue;
    const parts = meshes.map((m) =>
      bake(m.geometry, new Matrix4().multiplyMatrices(toLocal, m.matrixWorld)),
    );
    const merged = new Mesh(mergeGeometries(parts), meshes[0]!.material);
    for (const p of parts) p.dispose();
    merged.name = `${root.name || 'merged'}-static`;
    merged.layers.mask = meshes[0]!.layers.mask;
    merged.matrixAutoUpdate = false;
    root.add(merged);
    for (const m of meshes) {
      m.removeFromParent();
      removed.add(m.geometry);
    }
    folded += meshes.length - 1;
  }
  // Free source geometries nothing else still draws (a shared one may remain in a skipped part).
  root.traverse((o) => {
    if (o instanceof Mesh) removed.delete(o.geometry);
  });
  for (const g of removed) g.dispose();
  return folded;
}
