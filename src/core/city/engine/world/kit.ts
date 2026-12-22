import * as THREE from 'three';
import { loadModel } from '../assets';
import { type Rng } from '../util';
import { rayDistance } from './rayMesh';

// The city's models (public/models, made by scripts/build-models.mjs): building designs, the studio tower, the
// flying car and the studio's sofa. If they can't be loaded the scene falls back to its own generated shapes.

export interface Design {
  name: string;
  family: string;
  geo: THREE.BufferGeometry;
  /** natural size in metres, and the height of the body without its spire */
  w: number;
  h: number;
  d: number;
  body: number;
  /** centre and height of its tallest point, as fractions of the size */
  tip: THREE.Vector3;
  /** the same building with its spires taken off at the roof, and how long they were (absent if it has none) */
  bare?: { design: Design; spire: number };
}

export interface Kit {
  designs: Design[];
  studioTower: THREE.BufferGeometry;
  flyer: THREE.BufferGeometry;
}

/** Plain float attributes under the names the shaders use (the files hold packed, interleaved ones). */
function unpack(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const copy = (from: string, to: string) => {
    const a = src.getAttribute(from);
    if (!a) return;
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++)
      for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
    g.setAttribute(to, new THREE.BufferAttribute(out, a.itemSize));
  };
  copy('position', 'position');
  copy('normal', 'normal');
  copy('color', 'color');
  copy('_face', 'aFace');
  copy('_kind', 'aKind');
  const ix = src.index!;
  g.setIndex(
    new THREE.BufferAttribute(
      Uint32Array.from({ length: ix.count }, (_, i) => ix.getX(i)),
      1,
    ),
  );
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

const tipOf = (geo: THREE.BufferGeometry, w: number, h: number, d: number): THREE.Vector3 => {
  const p = geo.getAttribute('position');
  const tip = new THREE.Vector3(0, -1, 0);
  for (let i = 0; i < p.count; i++) if (p.getY(i) > tip.y) tip.fromBufferAttribute(p, i);
  return tip.set(tip.x / w, tip.y / h, tip.z / d);
};

/**
 * Takes the spires off: everything above the real roof (the height where the tops add up to 5 % of the plan) is
 * pressed down onto it, which leaves low plinths and no holes. Null if nothing much stands above the roof.
 */
function withoutSpires(m: Design): Design['bare'] {
  const p = m.geo.getAttribute('position');
  const ix = m.geo.index!;
  const tops: [number, number][] = []; // height, plan area
  for (let i = 0; i < ix.count; i += 3) {
    const [a, b, c] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    const area =
      ((p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) -
        (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a))) /
      2;
    if (area > 0) tops.push([Math.max(p.getY(a), p.getY(b), p.getY(c)), area]);
  }
  tops.sort((a, b) => b[0] - a[0]);
  let roof = 0;
  let sum = 0;
  for (const [y, area] of tops) {
    roof = y;
    if ((sum += area) > m.w * m.d * 0.05) break;
  }
  const spire = m.h - roof;
  if (spire < m.h * 0.06) return undefined;
  const geo = m.geo.clone();
  const q = geo.getAttribute('position');
  const face = geo.getAttribute('aFace');
  const cap = roof + 0.5;
  for (let i = 0; i < q.count; i++) {
    q.setY(i, Math.min(q.getY(i), cap));
    face.setW(i, Math.min(face.getW(i), cap));
  }
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return { design: { ...m, name: `${m.name}_bare`, geo, tip: tipOf(geo, m.w, m.h, m.d) }, spire };
}

const firstMesh = (o: THREE.Object3D): THREE.Mesh => {
  let m: THREE.Mesh | undefined;
  o.traverse((c) => (m ??= (c as THREE.Mesh).isMesh ? (c as THREE.Mesh) : undefined));
  if (!m) throw new Error(`No mesh in ${o.name}`);
  return m;
};

/** The studio's sofa, which is only seen from inside: it comes after the first view. */
export const loadSofa = (): Promise<THREE.Group> => loadModel('/models/sofa.glb');

export async function loadKit(): Promise<Kit> {
  const [city, tower, flyer] = await Promise.all(
    ['city', 'studio-tower', 'flyer'].map((n) => loadModel(`/models/${n}.glb`)),
  );
  const designs = city.children.map((node) => {
    const geo = unpack(firstMesh(node).geometry);
    const u = node.userData as { w: number; h: number; d: number; body: number; family: string };
    const design: Design = { name: node.name, geo, ...u, tip: tipOf(geo, u.w, u.h, u.d) };
    design.bare = withoutSpires(design);
    return design;
  });
  return {
    designs,
    studioTower: unpack(firstMesh(tower).geometry),
    flyer: unpack(firstMesh(flyer).geometry),
  };
}

/** One placed building: a design stretched to fill its lot. */
export interface Placed {
  design: Design;
  rot: number; // quarter turns
  mesh: THREE.Mesh; // never rendered: ray tests (signs, pipes and cables find the wall with it)
  box: THREE.Box3;
  x: number;
  z: number;
  h: number;
  body: number;
  aInfo: THREE.Vector4;
}

const proxyMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const FEATURE_MAX = 4;
const ray = new THREE.Ray();
const O = new THREE.Vector3();

export class Placer {
  readonly placed: Placed[] = [];
  private used = new Map<string, number>();
  readonly kit: Kit;
  constructor(kit: Kit) {
    this.kit = kit;
  }

  /**
   * Builds on the lot: picks the design whose proportions suit it (with some chance, so neighbours differ) and
   * stretches it to fill the ground. `h` is the height the body should have, `limit` what the tip may not pass.
   */
  add(
    rng: Rng,
    lot: { x: number; z: number; w: number; d: number; h: number },
    limit: number,
    opts: { near: boolean; flat: boolean; side: 1 | -1 },
    aInfo: THREE.Vector4,
  ): Placed {
    let best: { m: Design; odd: boolean } | null = null;
    let bestCost = Infinity;
    for (const m of this.kit.designs) {
      const uses = this.used.get(m.name) ?? 0;
      const feature = m.family === 'Feature';
      if (feature && (!opts.near || uses >= FEATURE_MAX || lot.h < 60)) continue;
      if (opts.flat && m.body < m.h * 0.9) continue;
      for (const odd of [false, true]) {
        const mw = odd ? m.d : m.w;
        const md = odd ? m.w : m.d;
        const stretch = Math.abs(Math.log(lot.w / lot.d / (mw / md)));
        const slender = Math.abs(
          Math.log(lot.h / Math.sqrt(lot.w * lot.d) / (m.body / Math.sqrt(mw * md))),
        );
        if (feature && stretch > 0.45) continue;
        const cost =
          stretch * 1.1 + slender * 0.7 + rng() * 1.0 + uses * 0.006 - (feature ? 0.9 : 0);
        if (cost < bestCost) {
          bestCost = cost;
          best = { m, odd };
        }
      }
    }
    const { m, odd } = best!;
    this.used.set(m.name, (this.used.get(m.name) ?? 0) + 1);
    const h = Math.min((lot.h * m.h) / m.body, limit);
    return this.put(m, lot, h, (odd ? 1 : 0) + (rng() < 0.5 ? 2 : 0), aInfo);
  }

  /** Stands one design on a lot: `h` is its full height with the spire, `rot` its quarter turns. */
  put(
    m: Design,
    lot: { x: number; z: number; w: number; d: number },
    h: number,
    rot: number,
    aInfo: THREE.Vector4,
  ): Placed {
    const odd = rot % 2 === 1;
    const mesh = new THREE.Mesh(m.geo, proxyMat);
    mesh.position.set(lot.x, 0, lot.z);
    mesh.rotation.y = (rot * Math.PI) / 2;
    mesh.scale.set((odd ? lot.d : lot.w) / m.w, h / m.h, (odd ? lot.w : lot.d) / m.d);
    mesh.updateMatrixWorld();
    const box = new THREE.Box3(
      new THREE.Vector3(lot.x - lot.w / 2, 0, lot.z - lot.d / 2),
      new THREE.Vector3(lot.x + lot.w / 2, h, lot.z + lot.d / 2),
    );
    const p: Placed = {
      design: m,
      rot,
      mesh,
      box,
      x: lot.x,
      z: lot.z,
      h,
      body: (h * m.body) / m.h,
      aInfo,
    };
    this.placed.push(p);
    return p;
  }

  /** Leaves spires on `keep` of the buildings that have them: the same share of the long ones as of the short. */
  thinSpires(rng: Rng, keep: number): void {
    const length = (p: Placed) => (p.design.bare!.spire * p.h) / p.design.h;
    const spired = this.placed
      .filter((p) => p.design.bare && p.aInfo.x < 2)
      .sort((a, b) => length(b) - length(a)); // 2 and up: landmarks
    let carry = rng();
    for (const p of spired) {
      carry += keep;
      if (carry >= 1) {
        carry -= 1;
        continue;
      }
      p.design = p.design.bare!.design;
      p.mesh.geometry = p.design.geo;
    }
  }

  /** Where the building's tallest point is. */
  tip(p: Placed): THREE.Vector3 {
    return new THREE.Vector3(
      p.design.tip.x * p.design.w,
      p.design.tip.y * p.design.h,
      p.design.tip.z * p.design.d,
    ).applyMatrix4(p.mesh.matrixWorld);
  }

  /** Distance from `from` along `dir` to the first building, or null within `far` metres. */
  cast(from: THREE.Vector3, dir: THREE.Vector3, far: number): number | null {
    ray.set(from, dir);
    let d: number | null = null;
    for (const p of this.placed) {
      if (Math.abs(p.x - from.x) > 120 || Math.abs(p.z - from.z) > 120) continue;
      if (!p.box.containsPoint(from)) {
        const hit = ray.intersectBox(p.box, O);
        if (!hit || hit.distanceTo(from) > far) continue;
      }
      const h = rayDistance(p.mesh, ray, far);
      if (h !== null && (d === null || h < d)) d = h;
    }
    return d;
  }

  /**
   * Hangs a w × h panel on the wall behind `at` (which faces along `n`): returns its centre on the wall's
   * foremost surface, or null where the wall is missing, too far back or too uneven.
   */
  mount(
    at: THREE.Vector3,
    n: THREE.Vector3,
    w: number,
    h: number,
    uneven = 1.4,
    back = 14,
  ): THREE.Vector3 | null {
    const side = new THREE.Vector3(-n.z, 0, n.x);
    const dir = n.clone().negate();
    let lo = Infinity;
    let hi = -Infinity;
    for (const [a, b] of [
      [0, 0],
      [-0.46, -0.46],
      [0.46, -0.46],
      [-0.46, 0.46],
      [0.46, 0.46],
    ]) {
      const d = this.cast(
        at
          .clone()
          .addScaledVector(n, 3)
          .addScaledVector(side, a * w)
          .add(new THREE.Vector3(0, b * h, 0)),
        dir,
        back + 3,
      );
      if (d === null) return null;
      lo = Math.min(lo, d);
      hi = Math.max(hi, d);
    }
    return hi - lo > uneven ? null : at.clone().addScaledVector(n, 3 - lo);
  }

  /** Height of the roof under (x, z), or null over open ground. */
  roofAt(x: number, z: number): number | null {
    const d = this.cast(new THREE.Vector3(x, 900, z), new THREE.Vector3(0, -1, 0), 899);
    return d === null ? null : 900 - d;
  }
}
