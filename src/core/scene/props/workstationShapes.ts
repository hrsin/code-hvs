/**
 * Shape helpers and the chair for the workstation prop (split from workstation.ts, phase 10 T7).
 * Plain three.js geometry; the prop merges these meshes per material after assembly.
 */
import {
  BoxGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  Path,
  PlaneGeometry,
  Shape,
  Vector2,
  type BufferGeometry,
  type Material,
} from 'three';

export const poly = (pts: ReadonlyArray<[number, number]>) =>
  new Shape(pts.map(([x, y]) => new Vector2(x, y)));
export const hole = (pts: ReadonlyArray<[number, number]>) =>
  new Path(pts.map(([x, y]) => new Vector2(x, y)));

/** A flat shape in the x/z plane (shape y = z), `thick` metres deep below y = 0. */
export function slab(shape: Shape, thick: number): BufferGeometry {
  return new ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).rotateX(Math.PI / 2);
}

export function roundedRect(w: number, h: number, r: number): Shape {
  const s = new Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Shell back with a dark mesh insert, seat, arms, gas lift and a five-star base (+z of the desk). */
export function createChair(ivory: Material, dark: Material): Group {
  const chair = new Group();
  chair.position.set(0, 0, 0.95);
  const back = new Mesh(
    new ExtrudeGeometry(roundedRect(0.56, 0.78, 0.18), { depth: 0.07, bevelEnabled: false }),
    ivory,
  );
  back.position.set(0, 1.02, 0.24);
  back.rotation.x = -0.16;
  const insert = new Mesh(new PlaneGeometry(0.36, 0.5), dark);
  insert.position.set(0, 1.02, 0.33);
  insert.rotation.set(-0.16, 0, 0);
  chair.add(back, insert);
  chair.add(new Mesh(new BoxGeometry(0.56, 0.08, 0.5), ivory).translateY(0.52));
  chair.add(new Mesh(new BoxGeometry(0.06, 0.05, 0.36), ivory).translateX(-0.33).translateY(0.72));
  chair.add(new Mesh(new BoxGeometry(0.06, 0.05, 0.36), ivory).translateX(0.33).translateY(0.72));
  chair.add(new Mesh(new CylinderGeometry(0.035, 0.035, 0.4, 10), dark).translateY(0.28));
  const spoke = new BoxGeometry(0.06, 0.05, 0.36).translate(0, 0.06, 0.18);
  for (let i = 0; i < 5; i++) {
    const s = new Mesh(spoke, ivory);
    s.rotation.y = (i / 5) * Math.PI * 2;
    chair.add(s);
  }
  return chair;
}
