/**
 * Formula Student EV on a hover-pad near the deck edge (Brief §4 → /experience). A low-poly
 * open-wheel car built from primitives (original design, no team livery or marks): extruded
 * tapered tub, sidepods, four wheels, front and rear wings, roll hoop, helmet. The pad floats
 * with a slow bob; hover pulses the accent stripes and the pad ring (rim-light pulse).
 */
import {
  BoxGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
  type Material,
} from 'three';
import { markBloom } from '../postfx';
import type { SceneTheme } from '../types';
import { ANCHORS } from '../world/layout';
import { mergeStatic } from '../world/mergeStatic';
import type { WorldContext, WorldPart } from '../world/types';
import { sceneObject } from './registry';

const TUB: ReadonlyArray<[number, number]> = [
  [-1.4, 0.1],
  [0.9, 0.1],
  [1.5, 0.17],
  [1.5, 0.24],
  [0.6, 0.4],
  [0.05, 0.52],
  [-0.45, 0.6],
  [-1.1, 0.55],
  [-1.4, 0.44],
];

export function createEv(ctx: WorldContext): WorldPart {
  const root = new Group();
  root.name = 'orion-ev';
  root.position.set(...ANCHORS.ev);
  const float = new Group(); // bobs
  root.add(float);

  const body = new MeshStandardMaterial({ roughness: 0.35, metalness: 0.5 });
  const carbon = new MeshStandardMaterial({ roughness: 0.6, metalness: 0.4 });
  const rubber = new MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  const stripe = new MeshBasicMaterial({ toneMapped: false });
  const padGlow = new MeshBasicMaterial({ toneMapped: false });
  const car = new Group();
  car.position.y = 0.08;
  car.scale.setScalar(1.3);
  car.rotation.y = 0.55; // three-quarter view from the deck
  const put = (g: BufferGeometry, m: Material, x: number, y: number, z: number, parent = car) => {
    const mesh = new Mesh(g, m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // Pad: steel disc, a glowing rim ring and a soft underglow disc.
  const pad = new Group();
  float.add(pad, car);
  put(new CylinderGeometry(2.05, 2.15, 0.16, 40), carbon, 0, 0, 0, pad);
  const ring = put(
    new TorusGeometry(2.1, 0.035, 6, 64).rotateX(Math.PI / 2),
    padGlow,
    0,
    0.08,
    0,
    pad,
  );
  const under = put(new CylinderGeometry(1.5, 1.5, 0.01, 32), padGlow, 0, -0.1, 0, pad);
  markBloom(ring);
  markBloom(under);

  // Tub: side profile extruded to width, centred.
  const tub = new ExtrudeGeometry(new Shape(TUB.map(([x, y]) => new Vector2(x, y))), {
    depth: 0.56,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.03,
    bevelSegments: 1,
  }).translate(0, 0, -0.28);
  put(tub, body, 0, 0, 0);
  for (const z of [-0.45, 0.45]) {
    put(new BoxGeometry(1.05, 0.26, 0.3), body, -0.45, 0.28, z); // sidepods
    put(new BoxGeometry(1.0, 0.025, 0.02), stripe, -0.45, 0.42, z + Math.sign(z) * 0.151);
  }
  put(new BoxGeometry(1.6, 0.02, 0.02), stripe, 0.4, 0.34, 0.29);
  put(new BoxGeometry(1.6, 0.02, 0.02), stripe, 0.4, 0.34, -0.29);

  // Wheels (rubber + rim faces).
  const wheel = new CylinderGeometry(0.26, 0.26, 0.22, 18).rotateX(Math.PI / 2);
  const rim = new CylinderGeometry(0.15, 0.15, 0.225, 12).rotateX(Math.PI / 2);
  for (const [x, z] of [
    [0.95, 0.64],
    [0.95, -0.64],
    [-0.85, 0.66],
    [-0.85, -0.66],
  ] as const) {
    put(wheel, rubber, x, 0.26, z);
    put(rim, carbon, x, 0.26, z);
  }
  // Wings + endplates, roll hoop, helmet.
  put(new BoxGeometry(0.42, 0.04, 1.4), carbon, 1.42, 0.1, 0);
  for (const z of [-0.7, 0.7]) put(new BoxGeometry(0.46, 0.16, 0.02), carbon, 1.42, 0.16, z);
  put(new BoxGeometry(0.36, 0.03, 1.05), carbon, -1.36, 0.92, 0);
  put(new BoxGeometry(0.3, 0.03, 1.05), carbon, -1.28, 1.02, 0);
  for (const z of [-0.53, 0.53]) put(new BoxGeometry(0.5, 0.46, 0.02), carbon, -1.32, 0.86, z);
  put(new BoxGeometry(0.05, 0.45, 0.05), carbon, -1.2, 0.62, 0);
  put(new BoxGeometry(0.34, 0.02, 1.08), stripe, -1.36, 0.94, 0);
  put(new TorusGeometry(0.26, 0.03, 6, 12, Math.PI).rotateY(Math.PI / 2), carbon, -0.5, 0.58, 0);
  put(new SphereGeometry(0.13, 12, 8), carbon, -0.2, 0.66, 0);
  car.traverse((o) => {
    if ((o as Mesh).material === stripe) markBloom(o);
  });
  ctx.root.add(root);
  // Car and pad ride the bobbing `float` as one: ~29 primitives → one mesh per material.
  mergeStatic(float);
  root.updateMatrix();
  root.matrixAutoUpdate = false;

  let hovered = false;
  let pulse = 0;
  const info = sceneObject('orion-ev', ctx.data, ctx.flags);
  ctx.interaction.register(root, { ...info, onHover: (on) => (hovered = on) });

  const base = { stripe: '#ffffff', pad: '#ffffff' };
  const applyTheme = (t: SceneTheme) => {
    body.color.set(t.palette.ivory);
    carbon.color.set(t.palette.iron);
    rubber.color.set(t.palette.concrete);
    base.stripe = t.palette.accent;
    base.pad = t.palette.primary;
  };
  applyTheme(ctx.theme);

  return {
    applyTheme,
    update(dt, t) {
      if (!ctx.reducedMotion) float.position.y = 0.32 + Math.sin(t * 1.3) * 0.05;
      else float.position.y = 0.32;
      pulse += ((hovered ? 1 : 0) - pulse) * Math.min(1, dt * 6);
      // Rim-light pulse while hovered (a slow breathe, well under 3 flashes/s).
      const beat = ctx.reducedMotion ? 1 : 0.75 + 0.25 * Math.sin(t * 5);
      const k = 1.4 + pulse * 1.6 * beat;
      stripe.color.set(base.stripe).multiplyScalar(k);
      padGlow.color.set(base.pad).multiplyScalar(0.9 + pulse * 1.4 * beat);
    },
  };
}
