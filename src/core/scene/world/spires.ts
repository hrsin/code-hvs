/**
 * Far-horizon gothic-industrial silhouettes (Brief §4): original forms only, no insignia.
 * Three lathe profiles (stepped cathedral spire, bulging hive tower, needle) and one extruded
 * twin-towered hall with a pointed gable. One instanced draw per form, on the city shader with
 * narrow lancet windows and thin fog so they read against the amber horizon.
 */
import {
  ExtrudeGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Quaternion,
  Shape,
  Vector2,
  Vector3,
  type BufferGeometry,
} from 'three';
import { createRng, range } from '@core/utils/random';
import { markBloom } from '../postfx';
import { createCityMaterial, type CityUniforms } from './cityMaterial';
import { STREET_Y } from './layout';
import type { WorldContext, WorldPart } from './types';

const lathe = (pts: ReadonlyArray<[number, number]>) =>
  new LatheGeometry(
    pts.map(([r, y]) => new Vector2(r, y)),
    8,
  );

function hall(): BufferGeometry {
  const outline: ReadonlyArray<[number, number]> = [
    [-35, 0],
    [-35, 95],
    [-31, 105],
    [-29, 150],
    [-27, 105],
    [-23, 95],
    [-23, 70],
    [0, 112],
    [23, 70],
    [23, 95],
    [27, 105],
    [29, 150],
    [31, 105],
    [35, 95],
    [35, 0],
  ];
  const shape = new Shape(outline.map(([x, y]) => new Vector2(x, y)));
  const g = new ExtrudeGeometry(shape, { depth: 46, bevelEnabled: false });
  g.translate(0, 0, -23);
  return g;
}

const FORMS: ReadonlyArray<{ name: string; geometry: () => BufferGeometry; count: number }> = [
  {
    name: 'cathedral',
    count: 5,
    geometry: () =>
      lathe([
        [16, 0],
        [16, 70],
        [12, 74],
        [12, 110],
        [9, 113],
        [9, 140],
        [6, 143],
        [5.5, 165],
        [3, 168],
        [1.2, 215],
        [0, 240],
      ]),
  },
  {
    name: 'hive',
    count: 4,
    geometry: () =>
      lathe([
        [12, 0],
        [14, 40],
        [11, 80],
        [13, 110],
        [8, 150],
        [9, 170],
        [4, 200],
        [2, 230],
        [0, 250],
      ]),
  },
  {
    name: 'needle',
    count: 5,
    geometry: () =>
      lathe([
        [9, 0],
        [9, 120],
        [7, 124],
        [7, 170],
        [4, 174],
        [0.6, 260],
        [0, 275],
      ]),
  },
  { name: 'hall', count: 4, geometry: hall },
];

export function createSpires(ctx: WorldContext, uniforms: CityUniforms): WorldPart {
  const rng = createRng(0x90d1c);
  const material = createCityMaterial(uniforms, { cell: [1.4, 4.6], fogScale: 0.2, hazeMix: 0.9 });
  const m = new Matrix4();
  const q = new Quaternion();
  const p = new Vector3();
  const s = new Vector3();
  const up = new Vector3(0, 1, 0);

  FORMS.forEach((form, fi) => {
    const geometry = form.geometry();
    const seeds = new Float32Array(form.count);
    const lit = new Float32Array(form.count);
    const mesh = new InstancedMesh(geometry, material, form.count);
    mesh.name = `spire-${form.name}`;
    for (let i = 0; i < form.count; i++) {
      // Spread each form across the horizon in its own slots so forms interleave.
      const slot = (i + fi / FORMS.length) / form.count;
      const x = -760 + slot * 1520 + range(rng, -60, 60);
      const z = range(rng, -780, -580);
      const k = range(rng, 0.85, 1.4);
      q.setFromAxisAngle(up, Math.floor(rng() * 8) * (Math.PI / 8));
      mesh.setMatrixAt(i, m.compose(p.set(x, STREET_Y, z), q, s.set(k, k, k)));
      seeds[i] = rng();
      lit[i] = range(rng, 0.1, 0.25);
    }
    geometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 1));
    geometry.setAttribute('aLit', new InstancedBufferAttribute(lit, 1));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.matrixAutoUpdate = false;
    markBloom(mesh);
    ctx.root.add(mesh);
  });
  // Theme and time come through the shared uniforms; nothing to do per frame here.
  return {};
}
