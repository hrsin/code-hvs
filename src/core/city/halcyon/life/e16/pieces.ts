import * as THREE from 'three/webgpu';
import { Geo, type PO } from './geo';

/** What the car is made of, and the shapes its parts are built from. */
export type P3 = [number, number, number];
export type P2 = [number, number];
export const WRAP: PO = { color: 0xffffff, rough: 0.2, tex: -2 };
export const CF: PO = { color: 0xffffff, rough: 0.35, tex: 7 };
export const BLK: PO = { color: 0x0b0c0d, rough: 0.55 };
export const ALU: PO = { color: 0xb9bcc0, rough: 0.28, metal: 0.95, tex: 5 };
export const STL: PO = { color: 0x5a5e62, rough: 0.35, metal: 0.9 };
export const GOLD: PO = { color: 0xd9a02c, rough: 0.26, metal: 0.95 };
export const ORG: PO = { color: 0xf0643a, rough: 0.22, tex: -3 };
export const RED: PO = { color: 0xd9284a, rough: 0.22, tex: -3 };
export const RUB: PO = { color: 0x0e0e0f, rough: 0.9, tex: -4 };
export const HV: PO = { color: 0xff6a00, rough: 0.45 };

export const superE = (w: number, y0: number, y1: number, e: number, n = 36): P2[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [
      Math.sign(c) * Math.pow(Math.abs(c), 2 / e) * w,
      (y0 + y1) / 2 + Math.sign(s) * Math.pow(Math.abs(s), 2 / e) * ((y1 - y0) / 2),
    ];
  });
/** Inverted, cambered aerofoil section, leading edge at the origin, chord toward +x. */
export function foil(c: number, t = 0.13, m = 0.09): P2[] {
  const up: P2[] = [];
  const lo: P2[] = [];
  for (let i = 0; i <= 14; i++) {
    const x = 0.5 - 0.5 * Math.cos((i / 14) * Math.PI);
    const th =
      5 *
      t *
      (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1015 * x ** 4);
    const p = 0.4;
    const y = -(x < p
      ? (m / (p * p)) * (2 * p * x - x * x)
      : (m / (1 - p) ** 2) * (1 - 2 * p + 2 * p * x - x * x));
    up.push([x * c, (y + th) * c]);
    lo.push([x * c, (y - th) * c]);
  }
  return [...up, ...lo.reverse().slice(1, -1)];
}
/** Wing element spanning x0..x1, leading edge at (y, z), pitched so the trailing edge rises. */
export function wing(
  g: Geo,
  c: number,
  x0: number,
  x1: number,
  y: number,
  z: number,
  deg: number,
  o: PO,
  m = 0.09,
) {
  const a = (deg * Math.PI) / 180;
  const p = foil(c, 0.13, m).map(
    ([u, v]) =>
      [z + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)] as P2,
  );
  const secs = [x0, x1].map((x) => ({ z: x, p }));
  g.push(0, 0, 0, 0);
  const S = secs.map((s) => ({ z: s.z, p: s.p }));
  const tmp = new Geo();
  tmp.loft(S, o);
  const b = tmp.build();
  const pos = b.getAttribute('position');
  const nor = b.getAttribute('normal');
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, pos.getZ(i), pos.getY(i), pos.getX(i));
    nor.setXYZ(i, nor.getZ(i), nor.getY(i), nor.getX(i));
  } // mirror swap flips winding
  const flip = (at: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => {
    for (let i = 0; i < at.count; i += 3) {
      const v = [at.getX(i + 1), at.getY(i + 1), at.getZ(i + 1)];
      at.setXYZ(i + 1, at.getX(i + 2), at.getY(i + 2), at.getZ(i + 2));
      at.setXYZ(i + 2, v[0]!, v[1]!, v[2]!);
    }
  };
  flip(pos);
  flip(nor);
  b.deleteAttribute('color');
  g.add(b, 0, 0, 0, o);
  g.pop();
}
export const plate = (g: Geo, prof: P2[], x: number, t: number, o: PO, holes: P2[][] = []) => {
  g.push(x, 0, 0, -Math.PI / 2);
  g.extrude(
    prof.map(([z, y]) => [z, y] as P2),
    t,
    0,
    0,
    -t / 2,
    o,
    0.0015,
    holes,
  );
  g.pop();
};
export const spring = (g: Geo, a: P3, b: P3, r: number, turns: number, w: number, o: PO) => {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const d = B.clone().sub(A);
  const u = new THREE.Vector3(0, 1, 0).cross(d).normalize();
  const v = d.clone().normalize().cross(u);
  const p: P3[] = [];
  const n = turns * 10;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const q = t * turns * 6.283;
    const c = A.clone()
      .addScaledVector(d, t)
      .addScaledVector(u, Math.cos(q) * r)
      .addScaledVector(v, Math.sin(q) * r);
    p.push([c.x, c.y, c.z]);
  }
  g.tube(p, w, o, n * 2, 5);
};
export const bolt = (g: Geo, x: number, y: number, z: number, o: PO = {}, r = 0.006) =>
  g.cyl(r, r, 0.006, 6, x, y, z, { ...ALU, ...o });
