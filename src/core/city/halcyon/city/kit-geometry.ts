import { Box3, BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three/webgpu';
import type { Bucket, Kit, Packed } from './kit';

/** three.js takes half floats; its types do not know them yet. */
const four = (a: Packed['cell']): BufferAttribute => new BufferAttribute(a as Float32Array, 4);

/** Packed faces as three.js geometry. Apart from `Kit`, so that a worker can build without loading three.js. */
export function geometry(p: Packed): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(p.pos, 3));
  g.setAttribute('normal', new BufferAttribute(p.nor, 4, true));
  g.setAttribute('uv', new BufferAttribute(p.uv, 2));
  g.setAttribute('aCell', four(p.cell));
  g.setAttribute('aInfo', four(p.info));
  g.setAttribute('aAux', new BufferAttribute(p.aux, 4));
  g.setIndex(new BufferAttribute(p.idx, 1));
  g.boundingBox = new Box3(new Vector3(...p.min), new Vector3(...p.max));
  g.boundingSphere = new Sphere(g.boundingBox.getCenter(new Vector3()), p.radius);
  return g;
}

/** Everything a kit has collected, one geometry to a material. */
export const geometries = (k: Kit): Map<Bucket, BufferGeometry> =>
  new Map([...k.pack()].map(([b, p]) => [b, geometry(p)]));
