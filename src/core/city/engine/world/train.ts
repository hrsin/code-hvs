import * as THREE from 'three';
import { SITES } from '../layout';
import type { Part } from '../types';

// An elevated maglev crossing the avenue on a viaduct: lit window bands and a cyan under-rail
// glow, looping across the city every ~40 s.

const SPAN = 900;
const CARS = 6;
const CAR_L = 17;
const SPEED = 42;

export function createTrain(): Part {
  const group = new THREE.Group();
  group.name = 'train';
  const { z, y } = SITES.train;
  const concrete = new THREE.MeshStandardMaterial({
    color: '#23252e',
    roughness: 0.85,
    metalness: 0.1,
  });
  const metal = new THREE.MeshStandardMaterial({
    color: '#2c303c',
    roughness: 0.35,
    metalness: 0.9,
  });
  const glow = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.4, 2.4, 3.2),
    toneMapped: false,
  });
  const windows = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.95, 0.78, 0.55),
    toneMapped: false,
  });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(SPAN * 2, 1.4, 6), concrete);
  deck.position.set(0, y - 1.2, z);
  group.add(deck);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(SPAN * 2, 0.12, 0.3), glow);
  rail.position.set(0, y - 0.45, z);
  group.add(rail);
  const nP = Math.floor((SPAN * 2) / 40);
  const pillars = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.2, y - 1.9, 2.2).translate(0, (y - 1.9) / 2, 0),
    concrete,
    nP,
  );
  const o = new THREE.Object3D();
  let n = 0;
  for (let i = 0; i < nP; i++) {
    const x = -SPAN + 20 + i * 40;
    if (Math.abs(x) < 16) continue; // keep the avenue clear
    o.position.set(x, 0, z);
    o.updateMatrix();
    pillars.setMatrixAt(n++, o.matrix);
  }
  pillars.count = n;
  pillars.computeBoundingSphere();
  group.add(pillars);

  const body = new THREE.InstancedMesh(
    new THREE.BoxGeometry(CAR_L - 0.6, 3.4, 3.6).translate(0, 1.9, 0),
    metal,
    CARS,
  );
  const band = new THREE.InstancedMesh(
    new THREE.BoxGeometry(CAR_L - 2, 0.9, 3.66).translate(0, 2.3, 0),
    windows,
    CARS,
  );
  const under = new THREE.InstancedMesh(
    new THREE.BoxGeometry(CAR_L - 1, 0.1, 2.6).translate(0, 0.12, 0),
    glow,
    CARS,
  );
  for (const m of [body, band, under]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(m);
  }
  return {
    object: group,
    update({ t }) {
      const head = ((t * SPEED) % (SPAN * 2 + CARS * CAR_L)) - SPAN;
      for (let i = 0; i < CARS; i++) {
        o.position.set(head - i * CAR_L, y - 0.3, z);
        o.updateMatrix();
        body.setMatrixAt(i, o.matrix);
        band.setMatrixAt(i, o.matrix);
        under.setMatrixAt(i, o.matrix);
      }
      body.instanceMatrix.needsUpdate =
        band.instanceMatrix.needsUpdate =
        under.instanceMatrix.needsUpdate =
          true;
    },
  };
}
