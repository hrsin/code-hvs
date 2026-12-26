import * as THREE from 'three/webgpu';
/** Look of one piece: colour, roughness, metal, own light, and which surface pattern it carries (see skin.ts). */
export interface PO {
  color?: THREE.ColorRepresentation;
  rough?: number;
  metal?: number;
  glow?: number;
  tex?: number;
  rx?: number;
  ry?: number;
  rz?: number;
}
const M = new THREE.Matrix4();
const E = new THREE.Euler();
const C = new THREE.Color();

/** Merges many small primitives into one geometry that carries its materials per vertex, so a whole machine draws in one call. Ported from the owner's earlier build. */
export class Geo {
  private p: number[] = [];
  private n: number[] = [];
  private c: number[] = [];
  private s: number[] = [];
  private u: number[] = [];
  stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sc: number | [number, number, number] = 1) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
      typeof sc === 'number' ? new THREE.Vector3(sc, sc, sc) : new THREE.Vector3(...sc),
    );
    this.stack.push(this.stack[this.stack.length - 1]!.clone().multiply(m));
    return this;
  }
  pop() {
    this.stack.pop();
    return this;
  }
  add(g: THREE.BufferGeometry, x = 0, y = 0, z = 0, o: PO = {}) {
    const src = g.index ? g.toNonIndexed() : g;
    M.makeRotationFromEuler(E.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ'))
      .setPosition(x, y, z)
      .premultiply(this.stack[this.stack.length - 1]!);
    const nm = new THREE.Matrix3().getNormalMatrix(M);
    const P = src.getAttribute('position');
    const N = src.getAttribute('normal');
    const UV = src.getAttribute('uv');
    const VC = src.getAttribute('color');
    const v = new THREE.Vector3();
    C.set(o.color ?? 0xffffff);
    const flip = M.determinant() < 0;
    for (let k = 0; k < P.count; k++) {
      const i = flip ? k - (k % 3) + [0, 2, 1][k % 3]! : k;
      v.fromBufferAttribute(P, i).applyMatrix4(M);
      this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      this.n.push(v.x, v.y, v.z);
      if (VC) this.c.push(C.r * VC.getX(i), C.g * VC.getY(i), C.b * VC.getZ(i));
      else this.c.push(C.r, C.g, C.b);
      this.s.push(o.rough ?? 0.7, o.metal ?? 0, o.glow ?? 0, o.tex ?? -1);
      if (UV) this.u.push(UV.getX(i), UV.getY(i));
      else this.u.push(0, 0);
    }
    if (src !== g) src.dispose();
    g.dispose();
    return this;
  }
  box(w: number, h: number, d: number, x = 0, y = 0, z = 0, o?: PO) {
    return this.add(new THREE.BoxGeometry(w, h, d), x, y, z, o);
  }
  cyl(r0: number, r1: number, h: number, seg: number, x = 0, y = 0, z = 0, o?: PO) {
    return this.add(new THREE.CylinderGeometry(r0, r1, h, seg), x, y, z, o);
  }
  sphere(r: number, x = 0, y = 0, z = 0, o?: PO, a = 14, b = 10) {
    return this.add(new THREE.SphereGeometry(r, a, b), x, y, z, o);
  }
  torus(R: number, r: number, x = 0, y = 0, z = 0, o?: PO, a = 8, b = 28, arc = Math.PI * 2) {
    return this.add(new THREE.TorusGeometry(R, r, a, b, arc), x, y, z, o);
  }
  tube(pts: [number, number, number][], r: number, o?: PO, seg = 0, rs = 6) {
    const v = pts.map((p) => new THREE.Vector3(...p));
    const c =
      v.length === 2
        ? new THREE.LineCurve3(v[0]!, v[1]!)
        : new THREE.CatmullRomCurve3(v, false, 'centripetal');
    return this.add(
      new THREE.TubeGeometry(c, seg || (v.length === 2 ? 1 : v.length * 5), r, rs),
      0,
      0,
      0,
      o,
    );
  }
  bar(a: [number, number, number], b: [number, number, number], r: number, o?: PO, rs = 6) {
    return this.tube([a, b], r, o, 1, rs);
  }
  lathe(pts: [number, number][], seg = 24, x = 0, y = 0, z = 0, o?: PO) {
    return this.add(
      new THREE.LatheGeometry(
        pts.map((p) => new THREE.Vector2(...p)),
        seg,
      ),
      x,
      y,
      z,
      o,
    );
  }
  extrude(
    pts: [number, number][],
    depth: number,
    x = 0,
    y = 0,
    z = 0,
    o?: PO,
    bevel = 0,
    holes: [number, number][][] = [],
  ) {
    const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p)));
    for (const h of holes) s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(...p))));
    return this.add(
      new THREE.ExtrudeGeometry(s, {
        depth,
        bevelEnabled: bevel > 0,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelSegments: 2,
        curveSegments: 12,
      }),
      x,
      y,
      z,
      o,
    );
  }
  quad(q: [number, number, number][], o?: PO) {
    const g = new THREE.BufferGeometry();
    const [a, b, c, d] = q as unknown as [number[], number[], number[], number[]];
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3),
    );
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1], 2));
    g.computeVertexNormals();
    return this.add(g, 0, 0, 0, o);
  }
  /** Skins a list of cross-sections (equal point counts) with smooth normals. */
  loft(secs: { z: number; p: [number, number][] }[], o?: PO, closed = true, caps = true) {
    const n = secs[0]!.p.length;
    const m = closed ? n : n - 1;
    const P: number[] = [];
    const I: number[] = [];
    const T: number[] = [];
    const row = closed ? n + 1 : n;
    secs.forEach((s, j) => {
      for (let i = 0; i < row; i++) {
        const q = s.p[i % n]!;
        P.push(q[0], q[1], s.z);
        T.push(i / m, j / (secs.length - 1));
      }
    });
    for (let j = 0; j < secs.length - 1; j++) {
      for (let i = 0; i < m; i++) {
        const a = j * row + i;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        I.push(a, b, d, a, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
    g.setIndex(I);
    g.computeVertexNormals();
    if (closed) {
      const N = g.getAttribute('normal') as THREE.BufferAttribute;
      for (let j = 0; j < secs.length; j++) {
        const a = j * row;
        const b = a + n;
        const v = new THREE.Vector3()
          .fromBufferAttribute(N, a)
          .add(new THREE.Vector3().fromBufferAttribute(N, b))
          .normalize();
        N.setXYZ(a, v.x, v.y, v.z);
        N.setXYZ(b, v.x, v.y, v.z);
      }
    }
    this.add(g, 0, 0, 0, o);
    if (caps && closed) {
      for (const [k, s] of [
        [0, secs[0]!],
        [1, secs[secs.length - 1]!],
      ] as const) {
        const sh = THREE.ShapeUtils.triangulateShape(
          s.p.map((q) => new THREE.Vector2(...q)),
          [],
        );
        const c: number[] = [];
        const ar = THREE.ShapeUtils.area(s.p.map((q) => new THREE.Vector2(...q))) > 0;
        for (const f of sh) {
          const f2 = (k === 1) === ar ? f : [f[0]!, f[2]!, f[1]!];
          for (const i of f2) c.push(s.p[i!]![0], s.p[i!]![1], s.z);
        }
        const cg = new THREE.BufferGeometry();
        cg.setAttribute('position', new THREE.Float32BufferAttribute(c, 3));
        cg.computeVertexNormals();
        this.add(cg, 0, 0, 0, o);
      }
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('aSurf', new THREE.Float32BufferAttribute(this.s, 4));
    this.p = this.n = this.c = this.s = this.u = [];
    return g;
  }
}
