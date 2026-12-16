import * as THREE from 'three';
import { STAGE } from '../layout';
import type { Part } from '../types';

// The projects stage: a low, dark polished platform round the race car's turntable, with a lit
// front lip. The orbit showcase (src/showcase) rings its project cards above it.
export function createStage(): Part {
  const root = new THREE.Group();
  root.name = 'projects-stage';
  const P = STAGE.platform;
  const deckMat = new THREE.MeshStandardMaterial({
    color: '#0d0e12',
    roughness: 0.22,
    metalness: 0.6,
  });
  const plat = new THREE.Mesh(new THREE.BoxGeometry(P.x1 - P.x0, P.h, P.z1 - P.z0), deckMat);
  plat.position.set((P.x0 + P.x1) / 2, P.h / 2, (P.z0 + P.z1) / 2);
  plat.receiveShadow = true;
  root.add(plat);
  const lip = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.03, P.z1 - P.z0),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#9fd8ff').multiplyScalar(1.6),
      toneMapped: false,
    }),
  );
  lip.position.set(P.x0 - 0.02, P.h - 0.02, (P.z0 + P.z1) / 2);
  root.add(lip);
  const night = deckMat.color.clone();
  const pale = new THREE.Color('#8b9098');
  return {
    object: root,
    // brushed steel by day: a black slab would be the one thing on the plaza the sun didn't reach
    day(d) {
      deckMat.color.lerpColors(night, pale, d);
      deckMat.roughness = 0.22 + 0.2 * d;
    },
  };
}
