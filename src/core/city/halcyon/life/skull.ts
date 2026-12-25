import { type BufferGeometry, SphereGeometry } from 'three/webgpu';

export const smooth = (a: number, b: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const bump = (x: number, y: number, cx: number, cy: number, w: number, h: number): number =>
  Math.exp(-(((x - cx) / w) ** 2) - ((y - cy) / h) ** 2);

/** The middle of the head, and its half width, height and depth. */
const MID = 1.668;

const W = 0.078;

const T = 0.121;

const D = 0.099;

/** A head facing -z, pushed out of a ball: narrow jaw, chin, brow, sockets and cheekbones. `shell` gives the size at a point relative to the skin, for hair. */
export function skull(shell?: (y: number, front: number) => number): BufferGeometry {
  const g = new SphereGeometry(1, 20, shell ? 14 : 16);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i);
    const b = p.getY(i);
    const c = p.getZ(i);
    const low = Math.max(0, -b);
    const y = MID + b * T;
    let x = a * W * (1 - 0.34 * low ** 1.7);
    let z = c * D * (c < 0 ? 1 - 0.1 * low : 1 - 0.42 * low ** 1.3);
    if (c < 0) {
      z *= 1 - 0.1 * (1 - Math.abs(a));
      const s = Math.abs(x);
      z +=
        0.011 * bump(s, y, 0.032, 1.674, 0.017, 0.013) -
        0.004 * bump(s, y, 0.026, 1.7, 0.03, 0.01) -
        0.004 * bump(s, y, 0.046, 1.645, 0.018, 0.016) -
        0.008 * bump(x, y, 0, 1.562, 0.026, 0.016);
    }
    if (shell) {
      const k = shell(y, -c);
      x *= k;
      z *= k;
      p.setXYZ(i, x, MID + b * T * (k > 1 ? 1 + (k - 1) * 0.7 : k), z);
    } else p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return seam(g, 20);
}

/** A ball's first and last column of points are the same place; their normals must agree, or the join shows as a crease. */
function seam(g: BufferGeometry, columns: number): BufferGeometry {
  const n = g.attributes.normal!;
  for (let i = 0; i + columns < n.count; i += columns + 1) {
    const j = i + columns;
    const x = n.getX(i) + n.getX(j);
    const y = n.getY(i) + n.getY(j);
    const z = n.getZ(i) + n.getZ(j);
    const l = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / l, y / l, z / l);
    n.setXYZ(j, x / l, y / l, z / l);
  }
  return g;
}
