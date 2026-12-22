import * as THREE from 'three';
import { shared, SUN_SHADOW_GLSL } from './shared';

// Day mode. `shared.uDay` runs 0 (night) to 1 (day); every shader reads it, and setDaylight() below moves the fog,
// the neon and the sky colours with it. The sun's shadow over the city is baked once into a depth map (the towers
// never move), so daylight costs a few texture reads and night costs nothing.

/**
 * Toward the sun: late morning, behind the camera as it flies south, so the faces it sees are lit. It stands 12° off
 * the avenue's axis: much further round and the towers keep both the avenue and the projects plaza in shadow.
 */
export const SUN_DIR = shared.uSunDir.value;

type Stop = [night: THREE.Color, dawn: THREE.Color, day: THREE.Color];
const stop = (n: string, m: string, d: string): Stop => [
  new THREE.Color(n),
  new THREE.Color(m),
  new THREE.Color(d),
];
const FOG = stop('#0b0716', '#5b4a68', '#8fb0c4');
const HORIZON = stop('#3a1a12', '#d9814f', '#d9c8b2');
const SUN = stop('#000000', '#ff9a5a', '#ffeed6');

const mix3 = (out: THREE.Color, s: Stop, d: number) =>
  d < 0.5 ? out.lerpColors(s[0], s[1], d * 2) : out.lerpColors(s[1], s[2], d * 2 - 1);

/** Moves every shared uniform to the blend `d`. */
export function setDaylight(d: number): void {
  shared.uDay.value = d;
  mix3(shared.uFogColor.value, FOG, d);
  mix3(shared.uHorizonColor.value, HORIZON, d);
  mix3(shared.uSunCol.value, SUN, d).multiplyScalar(1.9 * d);
  shared.uSkyAmb.value.setRGB(0.46, 0.57, 0.74).multiplyScalar(d);
  shared.uFogDensity.value = THREE.MathUtils.lerp(0.00105, 0.00074, d);
  shared.uNeon.value = THREE.MathUtils.lerp(1, 0.62, d);
}

const SHADOW_LAYER = 7;
/** metres: half the side of the square the shadow map covers, and its centre (the flight's corridor) */
const HALF = 560;
const CENTRE = new THREE.Vector3(0, 60, -420);

/**
 * Renders the casters' depth from the sun, once. Returns the target, to dispose with the engine. The lights are on and
 * `scene.environment` stays, though only depth is kept: without them every material would need another program.
 */
export function bakeSunShadow(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  casters: THREE.Object3D[],
  /** the map's side: 4096 takes 128 MB of the graphics memory, 2048 a quarter of that */
  side = 4096,
): THREE.WebGLRenderTarget {
  const size = Math.min(side, renderer.capabilities.maxTextureSize);
  const depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
  depth.minFilter = depth.magFilter = THREE.NearestFilter;
  const rt = new THREE.WebGLRenderTarget(size, size, {
    depthTexture: depth,
    generateMipmaps: false,
  });
  const cam = new THREE.OrthographicCamera(-HALF, HALF, HALF, -HALF, 1, 2600);
  cam.position.copy(CENTRE).addScaledVector(SUN_DIR, 1300);
  cam.lookAt(CENTRE);
  cam.updateMatrixWorld();
  cam.layers.set(SHADOW_LAYER);
  const marked: THREE.Object3D[] = [];
  for (const root of casters)
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || Array.isArray(m.material) || m.material.transparent || o.userData.moving)
        return;
      o.layers.enable(SHADOW_LAYER);
      marked.push(o);
    });
  scene.traverse((o) => {
    if (!(o as THREE.Light).isLight) return;
    o.layers.enable(SHADOW_LAYER);
    marked.push(o);
  });
  // the studio's own shadows are drawn once, with the first full picture: this camera sees only the casters
  const due = renderer.shadowMap.needsUpdate;
  renderer.shadowMap.needsUpdate = false;
  renderer.setRenderTarget(rt);
  renderer.clear();
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  renderer.shadowMap.needsUpdate = due;
  for (const o of marked) o.layers.disable(SHADOW_LAYER);
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  shared.uSunMat.value.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  shared.uSunMap.value = depth;
  shared.uSunTexel.value = 1 / size;
  return rt;
}

/**
 * Teaches the standard materials under `root` about day: the sun's light is shadowed by the baked map, and with
 * `lift` their near-black night colours rise to ones that read in sunlight.
 */
export function sunlit(root: THREE.Object3D, lift = true): void {
  const done = new Set<THREE.Material>();
  root.traverse((o) => {
    const mat = (o as THREE.Mesh).material;
    if (!(mat instanceof THREE.MeshStandardMaterial) || done.has(mat)) return;
    done.add(mat);
    const uLift = { value: lift ? 1 : 0 };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, {
        uLift,
        uDay: shared.uDay,
        uSunMap: shared.uSunMap,
        uSunMat: shared.uSunMat,
        uSunTexel: shared.uSunTexel,
      });
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nuniform float uDay, uLift;\n${SUN_SHADOW_GLSL}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, pow(diffuseColor.rgb, vec3(0.62)), uDay * uLift);`,
        )
        .replace(
          '#include <lights_fragment_begin>',
          THREE.ShaderChunk.lights_fragment_begin.replace(
            'getDirectionalLightInfo( directionalLight, directLight );',
            `getDirectionalLightInfo( directionalLight, directLight );
            if (uDay > 0.001) {
              mat3 toWorld = transpose(mat3(viewMatrix));
              directLight.color *= mix(1., sunVis(cameraPosition - toWorld * vViewPosition, toWorld * geometryNormal), uDay);
            }`,
          ) +
            (mat.transparent
              ? '\nreflectedLight.directSpecular *= 1. - uDay; // lamps do not glint in a window with daylight behind it'
              : ''),
        );
    };
    mat.needsUpdate = true;
  });
}
