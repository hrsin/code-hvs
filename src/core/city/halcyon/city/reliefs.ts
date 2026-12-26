import {
  DataArrayTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
} from 'three/webgpu';
const { cos, abs, max, min, sqrt, atan2, PI, floor, hypot } = Math;
const cl = (x: number) => max(0, min(1, x));
const fr = (x: number) => x - floor(x);
const ss = (a: number, b: number, x: number) => {
  const t = cl((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Carved Deco ornament as height functions over a unit tile. Index 0 is a plain face. */
export const RELIEFS: ((x: number, y: number) => number)[] = [
  () => 0,
  (x, y) => {
    const a = atan2(y - 0.04, x - 0.5);
    const r = hypot(x - 0.5, y - 0.04);
    const ray = abs(fr((a / PI) * 7) - 0.5) * 2;
    return (
      ss(0.98, 0.94, r) *
      (r < 0.2 ? ss(0.2, 0.17, r) : ss(0.12, 0.3, ray) * (0.4 + 0.6 * ss(0.2, 0.95, r)))
    );
  }, // sun fan
  (x, y) => {
    const v = fr(y * 2 - abs(x - 0.5) * 1.6);
    return ss(0.05, 0.14, v) * ss(0.62, 0.52, v);
  }, // chevrons
  (x) => {
    const v = abs(fr(x * 5) - 0.5) * 2;
    return sqrt(max(0, 1 - v * v));
  }, // reeds
  (x, y) => {
    const r = floor(y * 4);
    const u = fr(x * 3 + (r % 2) * 0.5) - 0.5;
    const w = fr(y * 4);
    const d = hypot(u, w * 0.75);
    return d < 0.52 ? 1 - w * 0.55 - ss(0.44, 0.52, d) * 0.5 : 0.15;
  }, // scales
  (x, y) => {
    const d = max(abs(x - 0.5) * 1.05, abs(y - 0.5));
    return floor(cl(1 - d * 2.05) * 4 + 0.4) / 4;
  }, // stepped lozenge
  (x, y) => {
    const u = fr(x * 2) - 0.5;
    const d = hypot(u, (y - 0.12) * 0.62);
    const k = abs(fr(d * 7) - 0.5) * 2;
    return ss(0.55, 0.5, d) * ss(0.2, 0.5, k) * 0.8 + ss(0.1, 0.05, abs(y - 0.94)) * 0.7;
  }, // fountain arcs
  (x, y) => {
    const u = x - 0.5;
    const stem = ss(0.05, 0.03, abs(u));
    const leaf = [0.25, 0.5, 0.75].reduce((m, h) => {
      const q = y - h - abs(u) * 0.9;
      return max(m, ss(0.1, 0.05, abs(q)) * ss(0.42, 0.36, abs(u)));
    }, 0);
    return max(stem, leaf);
  }, // stylised stalk
];
/** xy normal, z height, w cavity. Mipmapped, so carving fades to its average instead of shimmering. */
export function reliefTexture(n = 128): DataArrayTexture {
  const d = new Uint8Array(n * n * 4 * RELIEFS.length);
  let o = 0;
  for (const f of RELIEFS) {
    const at = (x: number, y: number) => f(fr((x + 0.5) / n + 1), fr((y + 0.5) / n + 1));
    const H = new Float64Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) H[y * n + x] = at(x, y);
    // whole steps are looked up instead of worked out again: a third of the time, and no byte more than one step off
    const h = (x: number, y: number) => H[((y + n) % n) * n + ((x + n) % n)]!;
    const R = 4 * cos(PI / 4);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++, o += 4) {
        const dx = (h(x + 1, y) - h(x - 1, y)) * 1.6;
        const dy = (h(x, y + 1) - h(x, y - 1)) * 1.6;
        const m =
          (h(x + 4, y) +
            h(x - 4, y) +
            h(x, y + 4) +
            h(x, y - 4) +
            at(x + R, y + R) +
            at(x + R, y - R) +
            at(x - R, y + R) +
            at(x - R, y - R)) /
          8;
        d[o] = 127.5 - 127 * max(-1, min(1, dx));
        d[o + 1] = 127.5 - 127 * max(-1, min(1, dy));
        d[o + 2] = 255 * h(x, y);
        d[o + 3] = 255 * cl(1 - (m - h(x, y)) * 1.3);
      }
    }
  }
  const t = new DataArrayTexture(d, n, n, RELIEFS.length);
  t.format = RGBAFormat;
  t.type = UnsignedByteType;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
