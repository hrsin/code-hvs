import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { mulberry32, range } from '@core/city/engine/util';
import { rayDistance } from '@core/city/engine/world/rayMesh';

// Where every sign hangs depends on these distances, so they must be three's own, to the last digit.
describe('rayDistance', () => {
  it('gives exactly the distances of THREE.Raycaster', () => {
    const rng = mulberry32(7);
    const geo = new THREE.TorusKnotGeometry(10, 3, 60, 8);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    mesh.position.set(40, 0, -300);
    mesh.rotation.y = Math.PI / 2;
    mesh.scale.set(1.3, 4, 0.8);
    mesh.updateMatrixWorld();
    const caster = new THREE.Raycaster();
    let hits = 0;
    for (let i = 0; i < 2000; i++) {
      const from = new THREE.Vector3(
        range(rng, 10, 70),
        range(rng, -60, 60),
        range(rng, -330, -270),
      );
      const dir = [
        new THREE.Vector3(i % 2 ? 1 : -1, 0, 0),
        new THREE.Vector3(0, 0, i % 2 ? 1 : -1),
        new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(range(rng, -1, 1), range(rng, -1, 1), 1).normalize(),
      ][i % 4];
      const far = range(rng, 5, 60);
      caster.set(from, dir);
      caster.far = far;
      const want = caster.intersectObject(mesh, false)[0]?.distance ?? null;
      expect(rayDistance(mesh, caster.ray, far)).toBe(want);
      if (want !== null) hits++;
    }
    expect(hits).toBeGreaterThan(100);
  });
});
