import {
  type BufferGeometry,
  type Group,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
} from 'three/webgpu';
import type { Mats } from './block';
import type { Bucket } from './kit';
/** Where one copy stands. `sx` widens it and `sy` makes it taller. */
export interface Copy {
  x: number;
  z: number;
  turn: number;
  sx?: number;
  sy?: number;
  tint?: number;
}
/** Draws a built shape many times, with one mesh to a material. Needs the `placed` materials. Returns what must be disposed of later. */
export function repeat(
  parts: Iterable<readonly [Bucket, BufferGeometry]>,
  at: readonly Copy[],
  m: Mats,
  into: Group,
  order = 0,
): { dispose(): void }[] {
  const each = new InstancedInterleavedBuffer(
    new Float32Array(
      at.flatMap((c) => {
        const v = c.tint ?? 1;
        return [v, v, v, c.x, c.z, Math.cos(c.turn), Math.sin(c.turn), c.sx ?? 1, c.sy ?? 1, 0];
      }),
    ),
    10,
  );
  const bin: { dispose(): void }[] = [];
  for (const [bucket, g] of parts) {
    const own = new InstancedBufferGeometry();
    for (const [k, a] of Object.entries(g.attributes)) own.setAttribute(k, a);
    own.setIndex(g.index);
    own.instanceCount = at.length;
    own.setAttribute('aTint', new InterleavedBufferAttribute(each, 3, 0));
    own.setAttribute('aPlace', new InterleavedBufferAttribute(each, 4, 3));
    own.setAttribute('aSize', new InterleavedBufferAttribute(each, 3, 7));
    const q = new Mesh(own, m[bucket]);
    q.frustumCulled = false;
    q.matrixAutoUpdate = false; // the copies' places are in the buffer
    q.receiveShadow = bucket !== 'lamp';
    q.renderOrder = order;
    into.add(q);
    bin.push(own);
  }
  return bin;
}
