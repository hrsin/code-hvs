/**
 * Phase-05 test scene: a grid floor, a few emissive boxes and fog, enough to prove the engine,
 * rig, interaction and post-processing. Phase 06 replaces it with the real props.
 */
import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  FogExp2,
  GridHelper,
  Group,
  LineBasicMaterial,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
  type Object3D,
  type Scene,
} from 'three';
import type { AssetLoader } from './loader';
import { markBloom } from './postfx';
import type { SceneTheme } from './types';

export interface TestBox {
  mesh: Mesh;
  id: string;
  label: string;
  route: string;
}

export interface TestScene {
  root: Group;
  boxes: TestBox[];
  applyTheme(theme: SceneTheme): void;
  /** Hover feedback: brighter emissive. */
  highlight(id: string, on: boolean): void;
  update(dt: number, elapsed: number): void;
}

const BOXES: ReadonlyArray<{
  id: string;
  label: string;
  route: string;
  color: keyof SceneTheme['palette'];
  at: [number, number];
  h: number;
}> = [
  {
    id: 'box-projects',
    label: 'Projects',
    route: '/projects',
    color: 'primary',
    at: [-4, -6],
    h: 3,
  },
  {
    id: 'box-experience',
    label: 'Experience',
    route: '/experience',
    color: 'accent',
    at: [0, -9],
    h: 5,
  },
  { id: 'box-skills', label: 'Skills', route: '/skills', color: 'amber', at: [4, -6], h: 2.5 },
  { id: 'box-contact', label: 'Contact', route: '/contact', color: 'primary', at: [7, -12], h: 7 },
];

/** Test assets (generated, see public/models/LICENSES.md); weights are their sizes in KB. */
export const TEST_ASSETS = {
  panel: { url: '/textures/test-panel.png', kb: 195 },
  beacon: { url: '/models/test-beacon.glb', kb: 2 },
} as const;

const BASE_GLOW = 1.6;
const HOVER_GLOW = 3.2;

export function createTestScene(scene: Scene, theme: SceneTheme, loader: AssetLoader): TestScene {
  const root = new Group();
  root.name = 'test-scene';
  const ambient = new AmbientLight();
  const key = new DirectionalLight();
  const grid = new GridHelper(80, 80);
  root.add(ambient, key, grid);

  const geometry = new BoxGeometry(1, 1, 1);
  const boxes: TestBox[] = BOXES.map((b) => {
    const mesh = new Mesh(geometry, new MeshStandardMaterial({ roughness: 0.4, metalness: 0.2 }));
    mesh.scale.set(1.4, b.h, 1.4);
    mesh.position.set(b.at[0], b.h / 2, b.at[1]);
    mesh.name = b.id;
    root.add(mesh);
    markBloom(mesh);
    return { mesh, id: b.id, label: b.label, route: b.route };
  });
  scene.add(root);

  // Assets arrive asynchronously; the scene renders without them until then.
  void loader
    .texture(TEST_ASSETS.panel.url, TEST_ASSETS.panel.kb)
    .then((tex) => {
      tex.colorSpace = SRGBColorSpace;
      for (const b of boxes) {
        const mat = b.mesh.material as MeshStandardMaterial;
        mat.emissiveMap = tex;
        mat.needsUpdate = true;
      }
    })
    .catch(() => {}); // reported through the loader's onError
  let beacon: Object3D | null = null;
  void loader
    .gltf(TEST_ASSETS.beacon.url, TEST_ASSETS.beacon.kb)
    .then((gltf) => {
      beacon = gltf.scene;
      beacon.position.set(7, 8.5, -12);
      markBloom(beacon);
      root.add(beacon);
    })
    .catch(() => {});

  const applyTheme = (t: SceneTheme) => {
    scene.background = new Color(t.background);
    scene.fog = new FogExp2(t.fog.color, t.fog.density);
    ambient.color.set(t.ambient.color);
    ambient.intensity = t.ambient.intensity;
    key.color.set(t.key.color);
    key.intensity = t.key.intensity;
    key.position.set(...t.key.position);
    const gridMat = grid.material as LineBasicMaterial;
    gridMat.color.set(t.palette.primary);
    gridMat.transparent = true;
    gridMat.opacity = 0.25;
    BOXES.forEach((b, i) => {
      const mat = boxes[i]!.mesh.material as MeshStandardMaterial;
      mat.color.set(t.palette.neutral);
      mat.emissive.set(t.palette[b.color]);
      mat.emissiveIntensity = BASE_GLOW;
    });
  };
  applyTheme(theme);

  return {
    root,
    boxes,
    applyTheme,
    highlight(id, on) {
      const box = boxes.find((b) => b.id === id);
      if (box)
        (box.mesh.material as MeshStandardMaterial).emissiveIntensity = on ? HOVER_GLOW : BASE_GLOW;
    },
    update(_dt, elapsed) {
      // A slow breathe so bloom and FPS probes have something moving to render.
      boxes.forEach((b, i) => (b.mesh.rotation.y = Math.sin(elapsed * 0.4 + i) * 0.3));
      if (beacon) beacon.rotation.y = elapsed * 0.8;
    },
  };
}
