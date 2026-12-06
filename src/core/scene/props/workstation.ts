/**
 * The hero prop (Brief §4): a white sculpted command desk echoing the reference form language
 * (faceted angular side frames with cut-outs, a raised monitor shelf, a recessed keyboard tray,
 * a shell chair), built only from extruded shapes and boxes. Live monitor UIs tick at ≤ 10 fps.
 * Local frame: monitors at −z, chair at +z; the group turns to face the hero camera.
 */
import {
  BoxGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  type BufferGeometry,
  type Material,
} from 'three';
import { markBloom } from '../postfx';
import type { TierConfig } from '../quality';
import type { SceneTheme } from '../types';
import { createSurface } from '../world/canvas';
import { ANCHORS } from '../world/layout';
import { mergeStatic } from '../world/mergeStatic';
import type { WorldContext, WorldPart } from '../world/types';
import { createCanLog, drawCells, drawMain, type MonitorColors } from './monitorUi';
import { sceneObject } from './registry';
import { createChair, hole, poly, roundedRect, slab } from './workstationShapes';

const MAIN_TEX = [512, 256] as const;
const SIDE_TEX = [256, 160] as const;

export interface Workstation extends WorldPart {
  group: Group;
}

export function createWorkstation(ctx: WorldContext): Workstation {
  const group = new Group();
  group.name = 'workstation';
  group.position.set(...ANCHORS.workstation);
  group.rotation.y = Math.atan2(-6, 7); // face the hero camera (behind-the-chair view)

  const ivory = new MeshStandardMaterial({ roughness: 0.32, metalness: 0.05 });
  const dark = new MeshStandardMaterial({ roughness: 0.5, metalness: 0.3 });
  const keyGlow = new MeshBasicMaterial({ toneMapped: false });
  const add = (
    g: BufferGeometry,
    mat: Material = ivory,
    at: [number, number, number] = [0, 0, 0],
  ) => {
    const mesh = new Mesh(g, mat);
    mesh.position.set(...at);
    group.add(mesh);
    return mesh;
  };

  // Desk top: faceted plan with a keyboard opening; tray sits lower inside it.
  const top = poly([
    [-1.3, -0.45],
    [1.3, -0.45],
    [1.5, -0.05],
    [1.25, 0.38],
    [0.55, 0.45],
    [-0.55, 0.45],
    [-1.25, 0.38],
    [-1.5, -0.05],
  ]);
  top.holes.push(
    hole([
      [-0.55, 0.02],
      [0.55, 0.02],
      [0.55, 0.36],
      [-0.55, 0.36],
    ]),
  );
  add(slab(top, 0.07), ivory, [0, 0.78, 0]);
  add(new BoxGeometry(1.12, 0.03, 0.36), dark, [0, 0.72, 0.19]); // tray
  add(new BoxGeometry(0.62, 0.02, 0.17), dark, [-0.1, 0.745, 0.18]); // keyboard
  add(new BoxGeometry(0.62, 0.004, 0.004), keyGlow, [-0.1, 0.757, 0.1]);

  // Side frames: angular hexagonal profile with a triangular cut-out (shape x = local z).
  const legShape = poly([
    [-0.42, 0],
    [0.32, 0],
    [0.56, 0.36],
    [0.42, 0.78],
    [-0.46, 0.78],
    [-0.58, 0.36],
  ]);
  legShape.holes.push(
    hole([
      [-0.18, 0.18],
      [0.26, 0.18],
      [0.04, 0.56],
    ]),
  );
  const leg = new ExtrudeGeometry(legShape, { depth: 0.14, bevelEnabled: false })
    .rotateY(-Math.PI / 2)
    .translate(0.07, 0, 0);
  add(leg, ivory, [-1.38, 0, 0]);
  add(leg, ivory, [1.38, 0, 0]);
  // Dark inset slots on the frames, as in the reference.
  add(new BoxGeometry(0.15, 0.02, 0.7), dark, [-1.38, 0.77, -0.02]);
  add(new BoxGeometry(0.15, 0.02, 0.7), dark, [1.38, 0.77, -0.02]);

  // Raised monitor shelf + uprights.
  add(new BoxGeometry(2.3, 0.05, 0.3), ivory, [0, 0.98, -0.3]);
  add(new BoxGeometry(0.06, 0.2, 0.2), ivory, [-1.1, 0.88, -0.3]);
  add(new BoxGeometry(0.06, 0.2, 0.2), ivory, [1.1, 0.88, -0.3]);

  // Monitors: rounded ivory frames with live canvas screens.
  const main = createSurface(MAIN_TEX[0], MAIN_TEX[1]);
  const side = createSurface(SIDE_TEX[0], SIDE_TEX[1]);
  const screenMat = (map: typeof main.texture) => new MeshBasicMaterial({ map, toneMapped: false });
  const monitor = new Group();
  monitor.position.set(0, 1.42, -0.32);
  monitor.add(
    new Mesh(
      new ExtrudeGeometry(roundedRect(1.14, 0.68, 0.07), {
        depth: 0.05,
        bevelEnabled: true,
        bevelSize: 0.01,
        bevelThickness: 0.01,
        bevelSegments: 2,
      }).translate(0, 0, -0.05),
      ivory,
    ),
  );
  const mainScreen = new Mesh(new PlaneGeometry(1.02, 0.56), screenMat(main.texture));
  mainScreen.position.z = 0.012;
  monitor.add(mainScreen);
  group.add(monitor);
  add(new BoxGeometry(0.08, 0.3, 0.04), ivory, [0, 1.12, -0.36]);

  const sideMon = new Group();
  sideMon.position.set(-0.98, 1.22, -0.24);
  sideMon.rotation.y = 0.45;
  sideMon.add(
    new Mesh(
      new ExtrudeGeometry(roundedRect(0.6, 0.4, 0.05), {
        depth: 0.04,
        bevelEnabled: false,
      }).translate(0, 0, -0.04),
      ivory,
    ),
  );
  const sideScreen = new Mesh(new PlaneGeometry(0.54, 0.33), screenMat(side.texture));
  sideScreen.position.z = 0.005;
  sideMon.add(sideScreen);
  group.add(sideMon);
  add(new BoxGeometry(0.05, 0.2, 0.04), ivory, [-0.98, 1.05, -0.26]);
  markBloom(mainScreen);
  markBloom(sideScreen);

  group.add(createChair(ivory, dark));

  // Slim tower speakers either side, and the glowing floor outline from the reference.
  for (const x of [-2.0, 2.0]) {
    add(new BoxGeometry(0.2, 1.3, 0.22), ivory, [x, 0.65, -0.55]);
    add(new PlaneGeometry(0.12, 0.5), dark, [x, 0.95, -0.438]);
  }
  const ring = roundedRect(4.6, 3.2, 0.5);
  ring.holes.push(roundedRect(4.46, 3.06, 0.44));
  const floorGlow = new MeshBasicMaterial({ toneMapped: false });
  const outline = new Mesh(slab(ring, 0.01), floorGlow);
  outline.position.set(0, 0.012, 0.3);
  group.add(outline);
  markBloom(outline);

  // A soft cool key so the white reads as white against the neon.
  const lamp = new PointLight(0xffffff, 6, 7, 2);
  lamp.position.set(0.4, 2.4, 1.6);
  group.add(lamp);
  ctx.root.add(group);
  // ~37 primitives → one mesh per material; only the hover-scaled monitor stays separate.
  mergeStatic(group, [monitor]);
  group.updateMatrix();
  group.matrixAutoUpdate = false;

  // Live UIs (synthetic data).
  const log = createCanLog();
  const cells = Array.from({ length: 12 }, (_, i) => 3.7 + 0.08 * Math.sin(i));
  let colors: MonitorColors;
  let acc = 0;
  let clock = 0;
  let period = 0.1;
  const redraw = () => {
    if (main.g)
      drawMain(
        main.g,
        MAIN_TEX[0],
        MAIN_TEX[1],
        log.lines(),
        colors,
        Math.floor(clock * 2) % 2 === 0,
      );
    if (side.g) drawCells(side.g, SIDE_TEX[0], SIDE_TEX[1], cells, colors);
    main.texture.needsUpdate = true;
    side.texture.needsUpdate = true;
  };

  let hover = 0;
  let hovered = false;
  const info = sceneObject('workstation', ctx.data, ctx.flags);
  ctx.interaction.register(group, { ...info, onHover: (on) => (hovered = on) });

  const applyTheme = (t: SceneTheme) => {
    ivory.color.set(t.palette.ivory);
    dark.color.set(t.palette.iron);
    floorGlow.color.set(t.palette.ivory).multiplyScalar(1.4);
    keyGlow.color.set(t.palette.primary).multiplyScalar(2);
    colors = {
      bg: t.background,
      text: t.palette.ivory,
      dim: t.palette.neutral,
      accent: t.palette.primary,
      warn: t.palette.amber,
    };
    redraw();
  };
  const setTier = (tier: TierConfig) => {
    period = tier.staticSkyline ? 0.2 : 0.1; // 5 fps on low, 10 fps otherwise
  };
  applyTheme(ctx.theme);
  setTier(ctx.tier);

  return {
    group,
    applyTheme,
    setTier,
    update(dt) {
      // Hover: the main screen eases slightly towards the viewer (Brief §4 "zooms slightly").
      hover += ((hovered ? 1 : 0) - hover) * Math.min(1, dt * 8);
      monitor.scale.setScalar(1 + hover * 0.06);
      if (ctx.reducedMotion) return;
      clock += dt;
      acc += dt;
      if (acc < period) return;
      acc = 0;
      log.step();
      cells.forEach(
        (v, i) => (cells[i] = Math.min(4.18, Math.max(3.4, v + Math.sin(clock * 0.7 + i) * 0.004))),
      );
      redraw();
    },
  };
}
