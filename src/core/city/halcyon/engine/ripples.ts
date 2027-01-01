import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
} from 'three/webgpu';
import { Rng } from './rng';

/** A tile of small waves: red and green how the surface leans, blue how high it stands. Made of whole waves, so it repeats without a seam. */
export function ripples(n = 256): DataTexture {
  const r = new Rng(91);
  const waves = Array.from({ length: 34 }, () => {
    const f = 2 + 20 * r.next() ** 1.6;
    const a = r.range(0, Math.PI * 2);
    const [x, y] = [Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f)];
    return { x, y, p: r.range(0, 6.3), h: 1 / Math.max(2, Math.hypot(x, y)) ** 1.15 };
  });
  const v = new Float32Array(n * n * 3);
  let most = 0;
  let high = 0;
  for (let i = 0; i < n * n; i++) {
    const s = ((i % n) / n) * Math.PI * 2;
    const t = (Math.floor(i / n) / n) * Math.PI * 2;
    for (const w of waves) {
      const q = w.x * s + w.y * t + w.p;
      v[i * 3]! += Math.cos(q) * w.h * w.x;
      v[i * 3 + 1]! += Math.cos(q) * w.h * w.y;
      v[i * 3 + 2]! += Math.sin(q) * w.h;
    }
    most = Math.max(most, Math.abs(v[i * 3]!), Math.abs(v[i * 3 + 1]!));
    high = Math.max(high, Math.abs(v[i * 3 + 2]!));
  }
  const d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    for (let j = 0; j < 3; j++) {
      d[i * 4 + j] = Math.round((v[i * 3 + j]! / (j < 2 ? most : high)) * 127 + 128);
    }
    d[i * 4 + 3] = 255;
  }
  const t = new DataTexture(d, n, n, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
