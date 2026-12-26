import type { BufferGeometry } from 'three/webgpu';

/** Edge of a search cell in metres: for the triangles of one shape, and for whole buildings on the map. */
const CELL = 9;

export const key = (x: number, y: number, z: number): number =>
  ((x + 2048) * 4096 + (y + 2048)) * 4096 + (z + 2048);

/** One building design, or one hand-made place. Its triangles are sorted into cells the first time anything comes near. */
export class Solid {
  private cells: Map<number, number[]> | null = null;
  private t!: Float32Array;
  private mark!: Uint32Array;
  private round = 0;
  constructor(private from: readonly BufferGeometry[]) {}
  get ready(): boolean {
    return this.cells !== null;
  }
  sort(): void {
    if (this.cells) return;
    let n = 0;
    for (const g of this.from) n += (g.index?.count ?? g.attributes.position!.count) / 3;
    const t = new Float32Array(n * 9);
    const cells = new Map<number, number[]>();
    let k = 0;
    for (const g of this.from) {
      const p = g.attributes.position!.array;
      const ix = g.index?.array;
      const m = ix ? ix.length : p.length / 3;
      for (let i = 0; i < m; i += 3) {
        for (let j = 0; j < 3; j++) {
          const v = (ix ? ix[i + j]! : i + j) * 3;
          t[k * 9 + j * 3] = p[v]!;
          t[k * 9 + j * 3 + 1] = p[v + 1]!;
          t[k * 9 + j * 3 + 2] = p[v + 2]!;
        }
        const o = k * 9;
        const lo = (a: number) => Math.min(t[o + a]!, t[o + a + 3]!, t[o + a + 6]!);
        const hi = (a: number) => Math.max(t[o + a]!, t[o + a + 3]!, t[o + a + 6]!);
        const x0 = lo(0);
        const x1 = hi(0);
        const y0 = lo(1);
        const y1 = hi(1);
        const z0 = lo(2);
        const z1 = hi(2);
        // a rivet or a glazing bar stops nobody
        if ((x1 - x0 < 0.35 ? 1 : 0) + (y1 - y0 < 0.35 ? 1 : 0) + (z1 - z0 < 0.35 ? 1 : 0) === 3) {
          continue;
        }
        const q = k++;
        for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) {
          for (let b = Math.floor(y0 / CELL); b <= Math.floor(y1 / CELL); b++) {
            for (let c = Math.floor(z0 / CELL); c <= Math.floor(z1 / CELL); c++) {
              const h = key(a, b, c);
              const l = cells.get(h);
              if (l) l.push(q);
              else cells.set(h, [q]);
            }
          }
        }
      }
    }
    this.t = t.slice(0, k * 9);
    this.mark = new Uint32Array(k);
    this.cells = cells;
  }
  /** Calls `hit` with every triangle whose cell touches a box in the shape's own space. */
  near(
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    hit: (t: Float32Array, o: number) => void,
  ): void {
    this.sort();
    const id = ++this.round;
    const C = this.cells!;
    for (let a = Math.floor((x - rx) / CELL); a <= Math.floor((x + rx) / CELL); a++) {
      for (let b = Math.floor((y - ry) / CELL); b <= Math.floor((y + ry) / CELL); b++) {
        for (let c = Math.floor((z - rx) / CELL); c <= Math.floor((z + rx) / CELL); c++) {
          const l = C.get(key(a, b, c));
          if (l) {
            for (const q of l) {
              if (this.mark[q] !== id) {
                this.mark[q] = id;
                hit(this.t, q * 9);
              }
            }
          }
        }
      }
    }
  }
}

/** Nearest point of a triangle to a point (Ericson, Real-Time Collision Detection). Writes into `out`. */
export function nearest(
  px: number,
  py: number,
  pz: number,
  a: readonly number[],
  out: number[],
): void {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = a as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const acx = cx - ax;
  const acy = cy - ay;
  const acz = cz - az;
  const set = (x: number, y: number, z: number) => {
    out[0] = x;
    out[1] = y;
    out[2] = z;
  };
  const d1 = abx * (px - ax) + aby * (py - ay) + abz * (pz - az);
  const d2 = acx * (px - ax) + acy * (py - ay) + acz * (pz - az);
  if (d1 <= 0 && d2 <= 0) {
    set(ax, ay, az);
    return;
  }
  const d3 = abx * (px - bx) + aby * (py - by) + abz * (pz - bz);
  const d4 = acx * (px - bx) + acy * (py - by) + acz * (pz - bz);
  if (d3 >= 0 && d4 <= d3) {
    set(bx, by, bz);
    return;
  }
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const v = d1 / (d1 - d3 || 1);
    set(ax + abx * v, ay + aby * v, az + abz * v);
    return;
  }
  const d5 = abx * (px - cx) + aby * (py - cy) + abz * (pz - cz);
  const d6 = acx * (px - cx) + acy * (py - cy) + acz * (pz - cz);
  if (d6 >= 0 && d5 <= d6) {
    set(cx, cy, cz);
    return;
  }
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const w = d2 / (d2 - d6 || 1);
    set(ax + acx * w, ay + acy * w, az + acz * w);
    return;
  }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6) || 1);
    set(bx + (cx - bx) * w, by + (cy - by) * w, bz + (cz - bz) * w);
    return;
  }
  const k = 1 / (va + vb + vc || 1);
  const v = vb * k;
  const w = vc * k;
  set(ax + abx * v + acx * w, ay + aby * v + acy * w, az + abz * v + acz * w);
}
