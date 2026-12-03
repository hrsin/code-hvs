import { BoxGeometry, Box3, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { mergeStatic } from '@core/scene/world/mergeStatic';

const meshes = (g: Group) => {
  const out: Mesh[] = [];
  g.traverse((o) => o instanceof Mesh && out.push(o));
  return out;
};

describe('mergeStatic', () => {
  it('folds meshes sharing a material into one, keeping their world placement', () => {
    const root = new Group();
    root.position.set(10, 0, 0);
    const a = new MeshBasicMaterial();
    const b = new MeshBasicMaterial();
    const box = new BoxGeometry(1, 1, 1);
    for (const x of [0, 2, 4]) root.add(new Mesh(box, a).translateX(x));
    const sub = new Group();
    sub.position.y = 3;
    sub.add(new Mesh(new BoxGeometry(1, 1, 1), a));
    root.add(sub, new Mesh(new BoxGeometry(1, 1, 1), b));

    expect(mergeStatic(root)).toBe(3);
    const left = meshes(root);
    expect(left).toHaveLength(2);
    const merged = left.find((m) => m.material === a)!;
    expect(merged.matrixAutoUpdate).toBe(false);
    merged.geometry.computeBoundingBox();
    const bb = merged.geometry.boundingBox as Box3;
    expect(bb.min.toArray()).toEqual([-0.5, -0.5, -0.5]);
    expect(bb.max.toArray()).toEqual([4.5, 3.5, 0.5]);
  });

  it('leaves skipped subtrees and separate bloom layers alone', () => {
    const root = new Group();
    const m = new MeshBasicMaterial();
    const moving = new Group();
    moving.add(new Mesh(new BoxGeometry(), m), new Mesh(new BoxGeometry(), m));
    const glow = new Mesh(new BoxGeometry(), m);
    glow.layers.enable(1);
    root.add(moving, glow, new Mesh(new BoxGeometry(), m));
    expect(mergeStatic(root, [moving])).toBe(0);
    expect(moving.children).toHaveLength(2);
    expect(meshes(root)).toHaveLength(4);
    expect(new Vector3().copy(glow.position).length()).toBe(0);
  });
});
