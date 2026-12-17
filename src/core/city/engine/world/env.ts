import * as THREE from 'three';

/**
 * A black reflection map, in place while the real ones are captured. It adds nothing to the picture, but with it the
 * materials use the same programs as later with the real maps (same size), instead of a set of their own.
 */
export function createDarkEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0, 0, 0);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene);
  pm.dispose();
  return rt.texture;
}
