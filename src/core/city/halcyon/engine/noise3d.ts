import {
  Data3DTexture,
  LinearFilter,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
} from 'three/webgpu';
import { Rng } from './rng';
const NEAREST = [0, -1, 1] as const;
/** Tileable cellular noise: 1 at feature points, 0 far from them. Inverted cells give clouds their billows. */
function cells(n: number, c: number, rng: Rng): Float32Array {
  const P = new Float32Array(c * c * c * 3);
  for (let i = 0; i < P.length; i++) P[i] = rng.next();
  const o = new Float32Array(n * n * n);
  const k = c / n;
  for (let z = 0, i = 0; z < n; z++) {
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++, i++) {
        const fx = x * k;
        const fy = y * k;
        const fz = z * k;
        const ix = Math.floor(fx);
        const iy = Math.floor(fy);
        const iz = Math.floor(fz);
        let m = 9;
        // nearest cells first, and none that lies farther off than the best so far: the same answer for a fraction of the work
        for (const a of NEAREST) {
          const far = a < 0 ? fz - iz : a > 0 ? iz + 1 - fz : 0;
          if (far * far >= m) continue;
          for (const b of NEAREST) {
            const wide = b < 0 ? fy - iy : b > 0 ? iy + 1 - fy : 0;
            if (far * far + wide * wide >= m) continue;
            for (const d of NEAREST) {
              const j =
                (((iz + a + c) % c) * c * c + ((iy + b + c) % c) * c + ((ix + d + c) % c)) * 3;
              const dx = ix + d + P[j]! - fx;
              const dy = iy + b + P[j + 1]! - fy;
              const dz = iz + a + P[j + 2]! - fz;
              const q = dx * dx + dy * dy + dz * dz;
              if (q < m) m = q;
            }
          }
        }
        o[i] = Math.max(0, 1 - Math.sqrt(m));
      }
    }
  }
  return o;
}
/** r: big billows, g: medium, b: fine wisps. */
export function cloudNoise(seed: number, n = 64): Data3DTexture {
  const rng = new Rng(seed);
  const A = cells(n, 4, rng);
  const B = cells(n, 8, rng);
  const C = cells(n, 13, rng);
  const d = new Uint8Array(n * n * n * 4);
  for (let i = 0; i < A.length; i++) {
    d[i * 4] = 255 * (A[i]! * 0.62 + B[i]! * 0.26 + C[i]! * 0.12);
    d[i * 4 + 1] = 255 * (B[i]! * 0.65 + C[i]! * 0.35);
    d[i * 4 + 2] = 255 * C[i]!;
    d[i * 4 + 3] = 255;
  }
  const t = new Data3DTexture(d, n, n, n);
  t.format = RGBAFormat;
  t.type = UnsignedByteType;
  t.minFilter = t.magFilter = LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
