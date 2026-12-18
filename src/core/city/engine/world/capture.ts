import * as THREE from 'three';
import { takeOut } from '../warmup';

// Real reflections without a downloaded HDRI: render the finished scene itself into a cube map
// from a chosen point and prefilter it (PMREM) for image-based lighting. Glossy surfaces then
// reflect the actual skyline, signs and moons instead of a stand-in. Done once at load
// time, so it costs nothing per frame.
export function captureEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  at: THREE.Vector3,
  /** the map in use meanwhile (createDarkEnvironment): the old one must not be reflected into the new one */
  dark: THREE.Texture,
  opts: {
    size?: number;
    near?: number;
    far?: number;
    hide?: THREE.Object3D[];
    keepCube?: (cube: THREE.CubeTexture) => void;
  } = {},
): THREE.Texture {
  const keep = !!opts.keepCube;
  const rt = new THREE.WebGLCubeRenderTarget(opts.size ?? 256, {
    type: THREE.HalfFloatType,
    generateMipmaps: keep,
    minFilter: keep ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
  });
  const cam = new THREE.CubeCamera(opts.near ?? 0.1, opts.far ?? 6000, rt);
  cam.position.copy(at);
  scene.add(cam);
  const putBack = takeOut(opts.hide ?? []);
  const env = scene.environment;
  scene.environment = dark;
  cam.update(renderer, scene);
  scene.environment = env;
  putBack();
  scene.remove(cam);

  const pm = new THREE.PMREMGenerator(renderer);
  const out = pm.fromCubemap(rt.texture);
  pm.dispose();
  // The raw cube (sharp, mipmapped) can be kept for custom shaders that sample it directly.
  if (keep) opts.keepCube!(rt.texture);
  else rt.dispose();
  return out.texture;
}

/** Give every standard material under `root` its own reflection map (overrides scene.environment). */
export function useEnvironment(root: THREE.Object3D, tex: THREE.Texture, intensity?: number): void {
  root.traverse((o) => {
    const mat = (o as THREE.Mesh).material;
    const list = Array.isArray(mat) ? mat : mat ? [mat] : [];
    for (const m of list) {
      if (m instanceof THREE.MeshStandardMaterial) {
        m.envMap = tex;
        if (intensity !== undefined) m.envMapIntensity *= intensity;
        m.needsUpdate = true;
      }
    }
  });
}

/** Swap one reflection map for another on every material under `root` that uses it (same size: no recompile). */
export function swapEnvironment(
  root: THREE.Object3D,
  from: THREE.Texture,
  to: THREE.Texture,
): void {
  root.traverse((o) => {
    const mat = (o as THREE.Mesh).material;
    for (const m of Array.isArray(mat) ? mat : mat ? [mat] : [])
      if (m instanceof THREE.MeshStandardMaterial && m.envMap === from) m.envMap = to;
  });
}
