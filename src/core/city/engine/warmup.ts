import * as THREE from 'three';

// Shader programs are nearly all of a first visit's wait. three.js makes one for each material and each way it is
// drawn: how many lights there are, whether there is a reflection map, and whether it goes to the screen or to a
// texture. Made as they are first drawn, they come one after another (18 s here); asked for together, the browser
// builds them side by side (1 to 2 s). So: one way to draw each material at start-up, all asked for at once.

/** What `WebGLProgram` has at run time and the typings leave out. */
interface Pending {
  isReady(): boolean;
}

/**
 * Builds the scene's programs side by side and waits for them without blocking the page. `target` matters: drawing
 * to the screen (null) and to a texture take different programs. What is under `skip` is left for later; its lights
 * still count, as every material's program depends on how many there are.
 */
export async function compileFor(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  target: THREE.WebGLRenderTarget | null,
  signal?: AbortSignal,
  skip: THREE.Object3D[] = [],
): Promise<void> {
  const left: [THREE.Mesh, THREE.Mesh['material']][] = [];
  for (const root of skip)
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.material) return;
      left.push([mesh, mesh.material]);
      mesh.material = undefined as unknown as THREE.Material; // three passes over what has none
    });
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  try {
    renderer.compile(scene, camera);
  } finally {
    renderer.setRenderTarget(before);
    for (const [mesh, material] of left) mesh.material = material;
  }
  // all programs, not three's compileAsync: that one watches only the last program of each material
  let waiting = [...((renderer.info.programs ?? []) as unknown as Pending[])];
  while (!signal?.aborted) {
    waiting = waiting.filter((p) => !p.isReady());
    if (!waiting.length) return;
    await new Promise((r) => setTimeout(r, 10));
  }
}

/**
 * Takes objects out of the picture for one drawing; call the result to put them back. Their lights go dark instead
 * of away: with fewer lights in the scene every material would need another program.
 */
export function takeOut(objects: THREE.Object3D[]): () => void {
  const undo: (() => void)[] = [];
  for (const root of objects)
    root.traverse((o) => {
      const light = o as THREE.Light;
      if (light.isLight) {
        const { intensity } = light;
        light.intensity = 0;
        undo.push(() => (light.intensity = intensity));
      } else {
        const { mask } = o.layers;
        o.layers.disableAll();
        undo.push(() => (o.layers.mask = mask));
      }
    });
  return () => undo.reverse().forEach((f) => f());
}
