import {
  Data3DTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RGBAFormat,
  Vector3,
} from 'three/webgpu';
import { T, type N } from './tsl';
const { uniform, texture3D, Fn, smoothstep, dot, max } = T;
/** A lamp, sign or shopfront as the grid sees it. `r` is roughly the emitter's own size, which keeps the light finite close by. */
export interface Emitter {
  p: [number, number, number];
  c: [number, number, number];
  power: number;
  r: number;
  n?: [number, number, number];
}
/** Coarse box of baked light from every sign and lamp. Red-green-blue energy in one volume, its main direction in another. */
export class GlowGrid {
  private colour: Data3DTexture;
  private dirs: Data3DTexture;
  private A: Uint16Array;
  private B: Uint16Array;
  private lo = uniform(new Vector3());
  private size = uniform(new Vector3(1, 1, 1));
  readonly level = uniform(1);
  constructor(
    private nx = 64,
    private ny = 48,
    private nz = 64,
  ) {
    const mk = () => {
      const d = new Uint16Array(nx * ny * nz * 4);
      const t = new Data3DTexture(d, nx, ny, nz);
      t.format = RGBAFormat;
      t.type = HalfFloatType;
      t.minFilter = t.magFilter = LinearFilter;
      t.unpackAlignment = 1;
      t.needsUpdate = true;
      return [d, t] as const;
    };
    [this.A, this.colour] = mk();
    [this.B, this.dirs] = mk();
  }
  /** Adds up all emitters, about a tenth of a second for the whole city; stops every few of them so that the page can answer. */
  *bake(lo: Vector3, hi: Vector3, list: readonly Emitter[]): Generator<void> {
    this.lo.value.copy(lo);
    this.size.value.copy(hi).sub(lo);
    const s = this.size.value;
    const { nx, ny, nz } = this;
    const sum = new Float32Array(nx * ny * nz * 6);
    for (const [i, e] of list.entries()) {
      if (i % 40 === 39) yield;
      const reach = Math.sqrt(e.power / 0.004);
      const a = (v: number, l: number, w: number, n: number) =>
        Math.max(0, Math.min(n - 1, Math.floor(((v - l) / w) * n)));
      const en = e.n;
      for (let z = a(e.p[2] - reach, lo.z, s.z, nz); z <= a(e.p[2] + reach, lo.z, s.z, nz); z++) {
        for (let y = a(e.p[1] - reach, lo.y, s.y, ny); y <= a(e.p[1] + reach, lo.y, s.y, ny); y++) {
          for (
            let x = a(e.p[0] - reach, lo.x, s.x, nx);
            x <= a(e.p[0] + reach, lo.x, s.x, nx);
            x++
          ) {
            const dx = e.p[0] - (lo.x + ((x + 0.5) / nx) * s.x);
            const dy = e.p[1] - (lo.y + ((y + 0.5) / ny) * s.y);
            const dz = e.p[2] - (lo.z + ((z + 0.5) / nz) * s.z);
            const d2 = dx * dx + dy * dy + dz * dz;
            const d = Math.sqrt(d2) || 1;
            let k = e.power / (d2 + e.r * e.r);
            if (en) k *= 0.12 + 0.88 * Math.max(0, -(dx * en[0] + dy * en[1] + dz * en[2]) / d);
            if (k < 0.002) continue;
            const j = (z * ny * nx + y * nx + x) * 6;
            const l = k * (e.c[0] * 0.3 + e.c[1] * 0.5 + e.c[2] * 0.2);
            sum[j]! += k * e.c[0];
            sum[j + 1]! += k * e.c[1];
            sum[j + 2]! += k * e.c[2];
            sum[j + 3]! += (dx / d) * l;
            sum[j + 4]! += (dy / d) * l;
            sum[j + 5]! += (dz / d) * l;
          }
        }
      }
    }
    yield;
    const H = DataUtils.toHalfFloat;
    for (let i = 0, n = nx * ny * nz; i < n; i++) {
      const r = sum[i * 6]!;
      const g = sum[i * 6 + 1]!;
      const b = sum[i * 6 + 2]!;
      const l = Math.max(1e-6, r * 0.3 + g * 0.5 + b * 0.2);
      this.A[i * 4] = H(r);
      this.A[i * 4 + 1] = H(g);
      this.A[i * 4 + 2] = H(b);
      for (let k = 0; k < 3; k++) this.B[i * 4 + k] = H(sum[i * 6 + 3 + k]! / l);
    }
    this.colour.needsUpdate = this.dirs.needsUpdate = true;
  }
  /** Light arriving at p on a face turned to n. */
  readonly at = Fn(([p, n]: N[]) => {
    const q = p.sub(this.lo).div(this.size).toVar();
    const e = max(q.sub(0.5).abs().sub(0.44), 0).mul(16.6);
    const edge = smoothstep(1, 0, max(e.x, max(e.y, e.z)));
    const c = texture3D(this.colour, q).rgb;
    const d = texture3D(this.dirs, q).xyz.toVar();
    const spread = d.length();
    return c
      .mul(max(dot(d, n).mul(0.75).add(spread.oneMinus().mul(0.35)).add(0.1), 0))
      .mul(edge)
      .mul(this.level);
  });
  /** All light passing through a point, whatever its direction: what a wet street mirrors. */
  readonly ahead = Fn(([p]: N[]) => {
    const q = p.sub(this.lo).div(this.size).toVar();
    const e = max(q.sub(0.5).abs().sub(0.44), 0).mul(16.6);
    return texture3D(this.colour, q)
      .rgb.mul(smoothstep(1, 0, max(e.x, max(e.y, e.z))))
      .mul(this.level);
  });
  dispose(): void {
    this.colour.dispose();
    this.dirs.dispose();
  }
}
