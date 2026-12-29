import { surfId, type Surf } from './surfaces';
/** Which shader draws a face: solid matter, a real window opening, a painted strip of windows (far), or a bare lamp. */
export type Bucket = 'solid' | 'glass' | 'strip' | 'lamp' | 'leaf';
export type P3 = readonly [number, number, number];
export interface Face {
  surf?: Surf;
  relief?: number;
  u0?: number;
  v0?: number; // continuous metre coordinates along the wall
  drip?: number;
  base?: number; // metres below the ledge above, metres above the ledge underneath (at the face's own top and bottom)
  ao?: [number, number];
  lamps?: number; // ao at bottom and top; spacing of wall lamps standing on the ledge underneath, 0 for none
  seedA?: number;
  seedB?: number;
  far?: boolean;
}
/** One bucket's faces as arrays. Holds nothing of three.js, so it can cross from a worker. */
export interface Packed {
  pos: Float32Array;
  nor: Int8Array;
  uv: Float32Array;
  cell: Float16Array | Float32Array;
  info: Float16Array | Float32Array;
  aux: Uint8Array;
  idx: Uint16Array | Uint32Array;
  min: P3;
  max: P3;
  radius: number;
}
class Bin {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  cell: number[] = [];
  info: number[] = [];
  aux: number[] = [];
  idx: number[] = [];
  n = 0;
}
/** Collects faces in metres and turns them into compact geometry. Each face knows its own size, so edges can wear and ledges can stain. */
export class Kit {
  readonly bins = new Map<Bucket, Bin>();
  private ox = 0;
  private oy = 0;
  private oz = 0;
  private c = 1;
  private s = 0;
  /** Moves and turns everything added afterwards. Returns a function that restores the previous frame. */
  at(x: number, y: number, z: number, turn = 0): () => void {
    const o = [this.ox, this.oy, this.oz, this.c, this.s] as const;
    const [wx, wz] = [x * this.c + z * this.s, -x * this.s + z * this.c];
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    this.ox += wx;
    this.oy += y;
    this.oz += wz;
    [this.c, this.s] = [this.c * c - this.s * s, this.s * c + this.c * s];
    return () => {
      [this.ox, this.oy, this.oz, this.c, this.s] = o;
    };
  }
  private bin(b: Bucket): Bin {
    let q = this.bins.get(b);
    if (!q) this.bins.set(b, (q = new Bin()));
    return q;
  }
  private vert(
    b: Bin,
    p: P3,
    n: P3,
    u: number,
    v: number,
    cell: readonly [number, number, number, number],
    drip: number,
    base: number,
    ao: number,
    lamps: number,
    aux: readonly [number, number, number, number],
  ): number {
    const { c, s } = this;
    b.pos.push(p[0] * c + p[2] * s + this.ox, p[1] + this.oy, -p[0] * s + p[2] * c + this.oz);
    b.nor.push(n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c);
    b.uv.push(u, v);
    b.cell.push(cell[0], cell[1], cell[2], cell[3]); // one by one: spreading them took a tenth of the city's building time
    b.info.push(drip, base, ao, lamps);
    b.aux.push(aux[0], aux[1], aux[2], aux[3]);
    return b.n++;
  }
  /** A flat or bent four-sided face: bottom left, bottom right, top right, top left as seen from outside. `n` may differ per side for smooth curves. */
  quad(
    bucket: Bucket,
    a: P3,
    b: P3,
    c: P3,
    d: P3,
    n: P3,
    f: Face = {},
    nr: P3 = n,
    ntop?: P3,
    ntr?: P3,
  ): void {
    const q = this.bin(bucket);
    const w =
      Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) ||
      Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]);
    const h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const u = f.u0 ?? 0;
    const v = f.v0 ?? a[1];
    const drip = f.drip ?? 50;
    const base = f.base ?? 50;
    const [a0, a1] = f.ao ?? [1, 1];
    const L = f.lamps ?? 0;
    const x = [f.surf ? surfId(f.surf) : 0, f.relief ?? 0, f.seedA ?? 0, f.seedB ?? 0] as const;
    const i = this.vert(q, a, n, u, v, [0, 0, w, h], drip + h, base, a0, L, x);
    this.vert(q, b, nr, u + w, v, [1, 0, w, h], drip + h, base, a0, L, x);
    this.vert(q, c, ntr ?? nr, u + w, v + h, [1, 1, w, h], drip, base + h, a1, L, x);
    this.vert(q, d, ntop ?? n, u, v + h, [0, 1, w, h], drip, base + h, a1, L, x);
    q.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** Upright rectangle: `o` is its bottom left corner, `r` the direction to the right, `n` outward. */
  wall(bucket: Bucket, o: P3, r: P3, n: P3, w: number, h: number, f: Face = {}): void {
    const x = o[0] + r[0] * w;
    const z = o[2] + r[2] * w;
    this.quad(bucket, o, [x, o[1], z], [x, o[1] + h, z], [o[0], o[1] + h, o[2]], n, f);
  }
  /** Horizontal rectangle facing up (or down). */
  flat(
    bucket: Bucket,
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    y: number,
    f: Face = {},
    up = true,
  ): void {
    const g = { ...f, u0: x0, v0: -z1 };
    if (up) this.quad(bucket, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], g);
    else this.quad(bucket, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], g);
  }
  /** Box centred on x, z and standing on y. `skip` leaves out faces: t top, b bottom, n -z, s +z, e +x, w -x. */
  box(
    surf: Surf,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    f: Face = {},
    skip = 'b',
    bucket: Bucket = 'solid',
  ): void {
    const X = w / 2;
    const Z = d / 2;
    const g = { surf, v0: y, ...f };
    if (!skip.includes('s')) {
      this.wall(bucket, [x - X, y, z + Z], [1, 0, 0], [0, 0, 1], w, h, { u0: x - X, ...g });
    }
    if (!skip.includes('n')) {
      this.wall(bucket, [x + X, y, z - Z], [-1, 0, 0], [0, 0, -1], w, h, { u0: -x - X, ...g });
    }
    if (!skip.includes('e')) {
      this.wall(bucket, [x + X, y, z + Z], [0, 0, -1], [1, 0, 0], d, h, { u0: -z - Z, ...g });
    }
    if (!skip.includes('w')) {
      this.wall(bucket, [x - X, y, z - Z], [0, 0, 1], [-1, 0, 0], d, h, { u0: z - Z, ...g });
    }
    const t = { surf, ao: f.ao ? ([f.ao[1], f.ao[1]] as [number, number]) : undefined, relief: 0 };
    if (!skip.includes('t')) this.flat(bucket, x - X, z - Z, x + X, z + Z, y + h, t);
    if (!skip.includes('b')) {
      this.flat(bucket, x - X, z - Z, x + X, z + Z, y, { ...t, ao: [0.6, 0.6] }, false);
    }
  }
  /** Surface of revolution from a profile of [radius, y], bottom to top. Straight-sided when `sides` is small. */
  lathe(
    surf: Surf,
    x: number,
    z: number,
    profile: readonly (readonly [number, number])[],
    sides: number,
    f: Face = {},
    smooth = true,
    bucket: Bucket = 'solid',
    a0 = 0,
    a1 = Math.PI * 2,
  ): void {
    let run = 0;
    for (let i = 0; i < profile.length - 1; i++) {
      const [r0, y0] = profile[i]!;
      const [r1, y1] = profile[i + 1]!;
      const len = Math.hypot(r1 - r0, y1 - y0);
      if (len < 1e-4) continue;
      const ny = (r0 - r1) / len;
      const nh = (y1 - y0) / len;
      const R = Math.max(r0, r1);
      for (let k = 0; k < sides; k++) {
        const p = a0 + ((a1 - a0) * k) / sides;
        const q = a0 + ((a1 - a0) * (k + 1)) / sides;
        const m = (p + q) / 2;
        const at = (a: number, r: number, y: number): P3 => [
          x + Math.sin(a) * r,
          y,
          z + Math.cos(a) * r,
        ];
        const nn = (a: number): P3 => [Math.sin(a) * nh, ny, Math.cos(a) * nh];
        this.quad(
          bucket,
          at(p, r0, y0),
          at(q, r0, y0),
          at(q, r1, y1),
          at(p, r1, y1),
          nn(smooth ? p : m),
          { surf, v0: run, u0: p * R, drip: 3, base: 6, ...f },
          nn(smooth ? q : m),
        );
      }
      run += len;
    }
  }
  /** The faces as compact arrays, ready for the graphics card. A worker can make these and hand them over (skyline.worker.ts). */
  pack(): Map<Bucket, Packed> {
    const out = new Map<Bucket, Packed>();
    for (const [k, b] of this.bins) {
      const m = b.n;
      const nor = new Int8Array(m * 4);
      for (let i = 0; i < m; i++) {
        for (let j = 0; j < 3; j++) nor[i * 4 + j] = Math.round(b.nor[i * 3 + j]! * 127);
      }
      const pos = new Float32Array(b.pos);
      out.set(k, {
        pos,
        nor,
        uv: new Float32Array(b.uv),
        cell: half(b.cell),
        info: half(b.info),
        aux: new Uint8Array(b.aux),
        idx: m > 65535 ? new Uint32Array(b.idx) : new Uint16Array(b.idx),
        ...bounds(pos),
      });
    }
    return out;
  }
  get triangles(): number {
    let n = 0;
    for (const b of this.bins.values()) n += b.idx.length / 3;
    return n;
  }
}
/** Half precision where the browser has it, as three.js's own Float16BufferAttribute does. */
const half = (a: number[]): Float16Array | Float32Array =>
  typeof Float16Array === 'undefined' ? new Float32Array(a) : new Float16Array(a);

/** The box round the points, and the radius of the sphere about its middle. */
function bounds(pos: Float32Array): Pick<Packed, 'min' | 'max' | 'radius'> {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const v = pos[i + j]!;
      if (v < min[j]!) min[j] = v;
      if (v > max[j]!) max[j] = v;
    }
  }
  const [x, y, z] = [0, 1, 2].map((j) => (min[j]! + max[j]!) * 0.5) as [number, number, number];
  let far = 0;
  for (let i = 0; i < pos.length; i += 3) {
    far = Math.max(far, (pos[i]! - x) ** 2 + (pos[i + 1]! - y) ** 2 + (pos[i + 2]! - z) ** 2);
  }
  return { min, max, radius: Math.sqrt(far) };
}

export const norm = (x: number, y: number, z: number): P3 => {
  const k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
  return [x * k, y * k, z * k];
};
