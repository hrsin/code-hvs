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
  type Scene,
} from 'three';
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

export function createTestScene(scene: Scene, theme: SceneTheme): TestScene {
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
    return { mesh, id: b.id, label: b.label, route: b.route };
  });
  scene.add(root);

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
      mat.emissiveIntensity = 1.6;
    });
  };
  applyTheme(theme);

  return {
    root,
    boxes,
    applyTheme,
    update(_dt, elapsed) {
      // A slow breathe so bloom and FPS probes have something moving to render.
      boxes.forEach((b, i) => (b.mesh.rotation.y = Math.sin(elapsed * 0.4 + i) * 0.3));
    },
  };
}
