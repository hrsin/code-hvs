import { pixelRatio, type Scans, World, type WorldOptions } from './world';
import {
  DoubleSide,
  type Material,
  type Object3D,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  WebGPURenderer,
} from 'three/webgpu';
import { refreshBundlesLightly, runBundlesInOrder } from './engine/bundles';
import { T } from './engine/tsl';
import { GlowGrid } from './engine/glow';
import { reliefTexture } from './city/reliefs';
import { lampMaterial, leafMaterial, stir } from './engine/extras';
import { glassMaterial } from './engine/glass';
import { Block, type Mats } from './city/block';
import { solidMaterial } from './engine/solid';
import { stripMaterial } from './engine/strip';
import { placed } from './engine/placed';
import type { SceneContent as Content } from './sections';
import type { Path } from './camera/path';
import { caughtUp, Pace } from './engine/pace';
import { MOODS } from './engine/moods';
import { applyMood, fogNode } from './engine/air';
import { loadScans } from './engine/textures';
import { files } from './engine/files';
import { loadHerald } from './life/herald/model';
import { clearance, gaps } from './city/clearance';
import { behind, sample } from './city/route';
import { shownFrom } from './city/later';
import { BACK } from '../opening/sheet';
import { skylineAhead } from './city/skyline-ahead';
import { HERALD, Landmarks } from './city/landmarks';
import { Hologram } from './life/herald/hologram';
import { Lettering } from './life/herald/lettering';
import { Vehicle } from './life/vehicle';
import { SunMap } from './engine/sunmap';
import { Sun } from './engine/light';
import { Sky } from './engine/sky';
import { Backdrop } from './city/backdrop';
import { Post } from './engine/post';
import { together } from './engine/front';
import { MoodBlend } from './engine/blend';
import { Picker } from './engine/picker';
import { Finds } from './life/finds';
import { Rng, SEED } from './engine/rng';

/** The renderer, with recorded groups drawn in the right order and refreshed lightly. */
async function renderer(canvas: HTMLCanvasElement, o: WorldOptions): Promise<WebGPURenderer> {
  const r = new WebGPURenderer({
    canvas,
    antialias: false,
    forceWebGL: o.webgl,
    powerPreference: 'high-performance',
    reversedDepthBuffer: true,
  } as never);
  await r.init();
  runBundlesInOrder(r);
  if (o.bundles) refreshBundlesLightly(r);
  return r;
}

/** The five materials the city is drawn with: `near` for what is built in place, `far` for buildings drawn many times over. */
function materials(picture: Scans, screens: Texture, coarse: boolean) {
  // materials read the scans through one node, so a sharper set can take their place later
  const lens = T.texture!(picture);
  const scans = lens as unknown as Scans;
  const glow = coarse ? new GlowGrid(32, 24, 32) : new GlowGrid();
  const shared = { scans, reliefs: reliefTexture(), glow };
  const tint = T.attribute!('aTint', 'vec3');
  const lamp = lampMaterial(screens);
  const leaf = leafMaterial(glow);
  const glass = glassMaterial(shared);
  const near: Mats = {
    solid: solidMaterial(shared),
    glass,
    strip: stripMaterial(shared),
    lamp,
    leaf,
  };
  const far: Mats = {
    solid: placed(solidMaterial(shared, tint)),
    glass: placed(glassMaterial(shared)),
    strip: placed(stripMaterial(shared, tint)),
    lamp: placed(lampMaterial(screens)),
    leaf: placed(leafMaterial(glow), stir),
  };
  return { lens, scans, glow, shared, near, far };
}

/**
 * Clear things seen from both sides are drawn twice, back and front, with a shader for each. Ours are single sheets, where
 * the order shows nothing, so a phone draws them once (ADR-111).
 */
function onePass(root: Object3D): void {
  root.traverse((o) => {
    for (const m of [(o as { material?: Material | Material[] }).material ?? []].flat()) {
      if (m.transparent && m.side === DoubleSide) m.forceSinglePass = true;
    }
  });
}

/** Puts everything on the canvas together, piece by piece, so that the page can answer in between. */
export async function createWorld(
  canvas: HTMLCanvasElement,
  content: Content,
  paths: readonly Path[],
  o: WorldOptions,
): Promise<World> {
  const pace = new Pace(o.pause);
  const marks: Record<string, number> = {};
  const mark = (n: string) => {
    marks[n] = Math.round(performance.now());
  };
  const route = sample(paths);
  const { near: detail, route: along, plain } = o.quality;
  const ahead = skylineAhead({
    route: route.map(({ x, y, z }) => ({ x, y, z })),
    q: { near: detail, route: along, plain },
  });
  const r = await renderer(canvas, o);
  mark('renderer');
  const ratio = pixelRatio(o.quality);
  r.setPixelRatio(ratio);
  r.setSize(innerWidth, innerHeight, false);
  r.shadowMap.enabled = true;
  // SSGI leaves grain on the WebGL 2 fallback that never settles; GTAO is clean there
  const webgpu = (r.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true;
  const gi = (o.gi ?? (o.quality.gi === 'ssgi' && !webgpu ? 'gtao' : o.quality.gi)) as
    'ssgi' | 'gtao' | 'none';
  const M = MOODS[o.mood];
  const scene = new Scene();
  const cam = new PerspectiveCamera(42, innerWidth / innerHeight, 0.3, 12000);
  applyMood(M);
  scene.fogNode = fogNode();
  scene.environmentIntensity = M.sky;
  const [picture, model, screens] = await Promise.all([
    loadScans(r, o.quality.scans, `${files.base}tex/`),
    loadHerald(`${files.base}models/herald.bin`),
    new TextureLoader().loadAsync(`${files.base}tex/screens.jpg`),
    document.fonts.load('40px Federo'),
    document.fonts.load('16px "IBM Plex Sans"'),
    document.fonts.load('600 16px "IBM Plex Sans"'),
    document.fonts.load('16px "IBM Plex Mono"'),
  ]);
  mark('files');
  o.progress(0.2, 'Cutting the stone');
  await o.pause();
  screens.colorSpace = SRGBColorSpace;
  screens.anisotropy = 4;
  const { lens, scans, glow, shared, near, far } = materials(picture, screens, o.quality.route);
  const made = await ahead();
  const shown = shownFrom([...route, ...behind(paths, BACK)]);
  const block = new Block(
    near,
    far,
    glow,
    scans,
    clearance(route),
    gaps(route),
    o.quality,
    made,
    // a phone's city has left out more already, by a measure of its own
    along ? undefined : shown,
  );
  {
    let n = 0;
    for (const chapter of block.build()) {
      if (chapter) o.progress(0.2 + Math.min(0.55, ++n * 0.045), 'Raising the towers');
      await pace.rest();
    }
  }
  const land = new Landmarks(near);
  for (const _ of land.build(content, shared, o.quality.route)) await pace.rest();
  scene.add(block.group, land.group);
  mark('city');
  o.progress(0.8, 'Raising the towers');
  await o.pause();
  const herald = new Hologram(model);
  const k = HERALD.h / 3.03;
  herald.group.scale.setScalar(k);
  herald.group.position.set(HERALD.at[0], HERALD.at[1] + 0.17 * k, HERALD.at[2]);
  herald.haze.value = 1;
  herald.strength.value = M.herald[0];
  herald.body.value = M.herald[1];
  scene.add(herald.group);
  const words = new Lettering([content.name.toUpperCase()]);
  scene.add(words.group);
  const cars = [new Vehicle('meteor', 'HV 19·58', shared, glow, undefined, block.coat)];
  await pace.rest();
  cars.forEach((c) => scene.add(c.group));
  mark('built');
  const sunMap = new SunMap(r);
  const sun = new Sun(scene, sunMap, ...o.quality.shadow);
  const sky = new Sky(r, scene);
  await pace.rest();
  sun.set(M);
  const backdrop = new Backdrop(sky);
  scene.add(sky.dome, backdrop.mesh);
  await pace.rest();
  sky.begin(M, true);
  await pace.rest();
  block.update(0, cam);
  block.skyline.showAll();
  const hide: Object3D[] = [
    sky.dome,
    backdrop.mesh,
    herald.group,
    words.group,
    block.swarm.mesh,
    block.swarm.heads,
    block.swarm.tails,
    block.people.group,
    block.threads.mesh,
    block.threads.lamps,
    block.steam.sprite,
    block.wisps.sprite,
    ...block.aloft.moving,
    block.dressing.lifts.mesh,
    block.rain.mesh,
    ...cars.map((c) => c.group),
  ];
  await sunMap.capture(scene, hide, [block.group, block.skyline.group, land.group], () =>
    caughtUp(r),
  );
  mark('sky');
  o.progress(1, 'Painting the sky');
  await o.pause();
  const front = together([land.tree.skills, land.ledger.board, land.deck.panels.sharp]);
  const post = new Post(r, scene, cam, sunMap, sky.noise, {
    front,
    gi,
    scale: o.scale,
    blur: o.blur,
    debug: o.debug,
    plain: o.quality.route,
  });
  post.exposure.value = M.exposure;
  const w = new World(
    r,
    scene,
    cam,
    block,
    land,
    words,
    cars,
    sun,
    sky,
    backdrop,
    sunMap,
    post,
    glow,
    shared,
    new MoodBlend(o.mood),
    near,
    herald,
    o.quality,
    new Picker(block.skyline.towers, block.skyline.lows),
    o.bundles,
  );
  w.thin(o.quality.traffic, o.quality.people, o.quality.rain);
  w.scale = o.scale;
  scene.add(w.gates.group, w.edge.group);
  w.finds = new Finds(
    new Rng(SEED).fork(21),
    content.name
      .split(' ')
      .map((s) => s[0]!)
      .join('')
      .toUpperCase(),
    [...block.dressing.neon, ...land.deck.neon],
    w.picker,
  );
  scene.add(w.finds.group);
  if (o.quality.route) for (const part of [scene, front.front]) onePass(part);
  Object.assign(w.marks, marks);
  w.lensOf = { node: lens, now: picture };
  return w;
}
