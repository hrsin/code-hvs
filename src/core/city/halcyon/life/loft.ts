import {
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  TubeGeometry,
  Vector3,
} from 'three/webgpu';
/** One cross section: position along z, centre, half width, height above and below centre, squareness. */
export interface Sec {
  z: number;
  x?: number;
  y: number;
  w: number;
  t: number;
  b: number;
  n?: number;
}
const cr = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 *
  (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
/** Smooth skin through cross sections. Angles in degrees, 0 = right side, 90 = top. */
export function loft(
  st: readonly Sec[],
  along: number,
  around: number,
  a0 = 0,
  a1 = 360,
): BufferGeometry {
  const full = a1 - a0 >= 360;
  const S: Required<Sec>[] = [];
  const m = st.length - 1;
  const g = (i: number) => st[Math.max(0, Math.min(m, i))]!;
  for (let i = 0; i <= m * along; i++) {
    const k = Math.min(m - 1, Math.floor(i / along));
    const t = i / along - k;
    const f = (q: (s: Sec) => number) => cr(q(g(k - 1)), q(g(k)), q(g(k + 1)), q(g(k + 2)), t);
    S.push({
      z: f((s) => s.z),
      x: f((s) => s.x ?? 0),
      y: f((s) => s.y),
      w: Math.max(
        0.001,
        f((s) => s.w),
      ),
      t: Math.max(
        0.001,
        f((s) => s.t),
      ),
      b: Math.max(
        0.001,
        f((s) => s.b),
      ),
      n: f((s) => s.n ?? 2),
    });
  }
  const P: number[] = [];
  const I: number[] = [];
  const C = full ? around : around + 1;
  for (const s of S) {
    for (let j = 0; j < C; j++) {
      const a = ((a0 + ((a1 - a0) * j) / around) * Math.PI) / 180;
      const c = Math.cos(a);
      const q = Math.sin(a);
      const e = 2 / s.n;
      P.push(
        s.x + Math.sign(c) * Math.abs(c) ** e * s.w,
        s.y + Math.sign(q) * Math.abs(q) ** e * (q > 0 ? s.t : s.b),
        s.z,
      );
    }
  }
  for (let i = 0; i < S.length - 1; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * C + j;
      const b = i * C + ((j + 1) % C);
      I.push(a, b, a + C, b, b + C, a + C);
    }
  }
  if (full) {
    for (const [r, flip] of [
      [0, false],
      [S.length - 1, true],
    ] as const) {
      const s = S[r]!;
      const o = P.length / 3;
      P.push(s.x, s.y, s.z);
      for (let j = 0; j < C; j++) {
        const a = r * C + j;
        const b = r * C + ((j + 1) % C);
        if (flip) I.push(o, a, b);
        else I.push(o, b, a);
      }
    }
  }
  const G = new BufferGeometry();
  G.setAttribute('position', new Float32BufferAttribute(P, 3));
  G.setIndex(I);
  G.computeVertexNormals();
  return G;
}
/** A bent tube. three.js measures a curve in 200 steps for every tube; a few to each given point are plenty, and there are thousands of tubes. */
export const tube = (
  p: readonly (readonly [number, number, number])[],
  r: number,
  n = 24,
  closed = false,
  sides = 7,
): BufferGeometry => {
  const c = new CatmullRomCurve3(
    p.map((q) => new Vector3(...q)),
    closed,
    'centripetal',
  );
  c.arcLengthDivisions = Math.max(12, p.length * 4);
  const g = new TubeGeometry(c, n, r, sides, closed);
  g.deleteAttribute('uv');
  return g;
};
/** A straight one, worked out directly. Laid out like a tube, so the two can be merged. */
export function rod(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  r: number,
  sides = 7,
): BufferGeometry {
  const d = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  const u = new Vector3()
    .crossVectors(d, Math.abs(d.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0))
    .normalize();
  const v = new Vector3().crossVectors(d, u);
  const P: number[] = [];
  const N: number[] = [];
  const I: number[] = [];
  for (const q of [a, b]) {
    for (let i = 0; i <= sides; i++) {
      const t = (i / sides) * Math.PI * 2;
      const c = Math.cos(t);
      const s = Math.sin(t);
      const x = u.x * c + v.x * s;
      const y = u.y * c + v.y * s;
      const z = u.z * c + v.z * s;
      N.push(x, y, z);
      P.push(q[0] + x * r, q[1] + y * r, q[2] + z * r);
    }
  }
  for (let i = 0; i < sides; i++) {
    const o = i + sides + 1;
    I.push(i, i + 1, o, o, i + 1, o + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new Float32BufferAttribute(N, 3));
  g.setIndex(I);
  return g;
}
export const mirror = (g: BufferGeometry): BufferGeometry => {
  const q = g.clone();
  q.scale(-1, 1, 1);
  const i = q.index!;
  for (let k = 0; k < i.count; k += 3) {
    const t = i.getX(k);
    i.setX(k, i.getX(k + 1));
    i.setX(k + 1, t);
  }
  q.computeVertexNormals();
  return q;
};
