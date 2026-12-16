import * as THREE from 'three';

// A tiny neon "room" baked into a PMREM environment map. Metal and glass pick up magenta/cyan
// highlights from it, so the car and the railings read as reflective without any real-time lights.
export function createNeonEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.004, 0.003, 0.01);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const strip = (
    color: THREE.ColorRepresentation,
    intensity: number,
    pos: [number, number, number],
    scale: [number, number, number],
  ) => {
    const m = new THREE.Mesh(
      box,
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) }),
    );
    m.position.set(...pos);
    m.scale.set(...scale);
    scene.add(m);
  };
  strip('#ff2bd6', 3, [-6, 2, -3], [0.4, 6, 8]);
  strip('#19f0ff', 3, [6, 1, 2], [0.4, 5, 7]);
  strip('#ff9a3c', 2.2, [0, 6, -8], [14, 1.2, 0.4]);
  strip('#8a4dff', 1.5, [0, -4, 0], [12, 0.3, 12]);
  strip('#ffffff', 1.2, [0, 8, 0], [3, 0.2, 10]);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.03);
  pm.dispose();
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose();
  });
  box.dispose();
  return rt.texture;
}
