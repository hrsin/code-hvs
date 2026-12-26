import { describe, expect, it } from 'vitest';
import { BoxGeometry, Matrix4, type MeshStandardNodeMaterial } from 'three/webgpu';
import { Herd, marks } from '@core/city/halcyon/life/fleet/coat';
import { FLEET } from '@core/city/halcyon/life/fleet';
import type { Shape } from '@core/city/halcyon/life/fleet/parts';

const shape = (): Shape => ({
  parts: { paint: new BoxGeometry().toNonIndexed() },
  heads: [],
  tails: [],
  seams: [1, 2],
  wear: 0.3,
  flash: true,
  blackout: false,
  length: 4,
});
const coat = {} as MeshStandardNodeMaterial;

describe("the one paint of a phone's vehicles (ADR-111)", () => {
  it('tells the models apart by six seams, the wear and the flashing', () => {
    expect(marks(shape())).toEqual([1, 2, 99, 99, 99, 99, 0.3, 1]);
  });

  it('gives every model the same attributes, so that they share a shader', () => {
    const names = FLEET.map((t) =>
      Object.keys(new Herd(t.build(2), coat, 1).mesh.geometry.attributes),
    );
    for (const n of names) expect(n).toEqual(names[0]);
  });

  it('stays within what a graphics card reads for one mesh', () => {
    const { attributes } = new Herd(FLEET[0]!.build(1), coat, 2).mesh.geometry;
    expect(Object.keys(attributes).length + 3).toBeLessThanOrEqual(16); // three more for the livery
    const buffers = new Set(
      Object.values(attributes).map((a) => (a as { data?: object }).data ?? a),
    );
    expect(buffers.size + 3).toBeLessThanOrEqual(8);
  });

  it("keeps each copy's place, and the one it had the picture before", () => {
    const herd = new Herd(shape(), coat, 2);
    const at = (name: string, i: number) => herd.mesh.geometry.attributes[name]!.getW(i);
    herd.setMatrixAt(1, new Matrix4().makeTranslation(5, 6, 7));
    expect([at('aRow0', 1), at('aRow1', 1), at('aRow2', 1)]).toEqual([5, 6, 7]);
    expect(at('aRow3', 1)).toBe(5); // new here: it has not moved
    herd.setMatrixAt(1, new Matrix4().makeTranslation(8, 6, 7));
    expect([at('aRow0', 1), at('aRow3', 1)]).toEqual([8, 5]);
    expect(at('aRow0', 0)).toBe(0); // its neighbour is left alone
  });
});
