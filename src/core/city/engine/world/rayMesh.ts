import * as THREE from 'three';

// Finding the walls for the signs, pipes and cables takes thousands of rays at start-up. Raycaster tests every
// triangle of a building for each; this looks at a triangle only if the ray passes near its box, then does the same
// maths, so the distances are the same.

/** Six numbers for each triangle: its lowest and highest x, y and z, in the geometry's own space. */
const boxes = new WeakMap<THREE.BufferGeometry, Float64Array>();

function boxesOf(geo: THREE.BufferGeometry): Float64Array {
  const known = boxes.get(geo);
  if (known) return known;
  const p = geo.getAttribute('position');
  const ix = geo.index!;
  const out = new Float64Array(ix.count * 2);
  for (let i = 0, o = 0; i < ix.count; i += 3, o += 6)
    for (let k = 0; k < 3; k++) {
      const [a, b, c] = [0, 1, 2].map((j) => p.getComponent(ix.getX(i + j), k));
      out[o + k] = Math.min(a, b, c);
      out[o + 3 + k] = Math.max(a, b, c);
    }
  boxes.set(geo, out);
  return out;
}

const SLACK = 0.01; // metres: rounding must not lose a triangle that the ray just touches
const inverse = new THREE.Matrix4();
const local = new THREE.Ray();
const end = new THREE.Vector3();
const [A, B, C, hit] = [0, 1, 2, 3].map(() => new THREE.Vector3());

/** World distance along `ray` to the first triangle of `mesh`, either side of it; null within `far` metres. */
export function rayDistance(mesh: THREE.Mesh, ray: THREE.Ray, far: number): number | null {
  const geo = mesh.geometry;
  const p = geo.getAttribute('position');
  const ix = geo.index!;
  const box = boxesOf(geo);
  inverse.copy(mesh.matrixWorld).invert();
  local.copy(ray).applyMatrix4(inverse);
  ray.at(far, end).applyMatrix4(inverse);
  const from = local.origin;
  const x0 = Math.min(from.x, end.x) - SLACK;
  const x1 = Math.max(from.x, end.x) + SLACK;
  const y0 = Math.min(from.y, end.y) - SLACK;
  const y1 = Math.max(from.y, end.y) + SLACK;
  const z0 = Math.min(from.z, end.z) - SLACK;
  const z1 = Math.max(from.z, end.z) + SLACK;
  let best: number | null = null;
  for (let o = 0; o < box.length; o += 6) {
    if (box[o] > x1 || box[o + 3] < x0) continue;
    if (box[o + 1] > y1 || box[o + 4] < y0) continue;
    if (box[o + 2] > z1 || box[o + 5] < z0) continue;
    const i = o / 2;
    A.fromBufferAttribute(p, ix.getX(i));
    B.fromBufferAttribute(p, ix.getX(i + 1));
    C.fromBufferAttribute(p, ix.getX(i + 2));
    if (!local.intersectTriangle(A, B, C, false, hit)) continue;
    const d = ray.origin.distanceTo(hit.applyMatrix4(mesh.matrixWorld));
    if (d <= far && (best === null || d < best)) best = d;
  }
  return best;
}
