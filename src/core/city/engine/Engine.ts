import * as THREE from 'three';
import { TIERS, type Tier } from './quality';
import { createFpsProbe, createSharpness, downgrade } from '../quality';
import { shared, COLORS } from './shared';
import { nextFrame, clamp, smoothstep, damp } from './util';
import {
  flyStep,
  TOTAL,
  SECTION_IDS,
  sectionOpacity,
  sectionAnchor,
  readSections,
  type SectionId,
} from './timeline';
import { CameraRig, cameraCorridor } from './rig';
import { Brush } from './brush';
import { Post } from './post';
import { Picker, type HoverInfo, type Target } from './picker';
import { PROJECTS_EYE, SITES } from './layout';
import { createSky } from './world/sky';
import { loadKit } from './world/kit';
import { createBuildings } from './world/buildings';
import { createGround } from './world/ground';
import { createRain } from './world/rain';
import { createSigns } from './world/signs';
import { createTraffic } from './world/traffic';
import { createStreet } from './world/street';
import { createAtmosphere } from './world/atmosphere';
import { createTrain } from './world/train';
import { createMetro } from './world/metro';
import { createScreens } from './world/screens';
import { createHeroCar } from './world/car';
import { createDataTower } from './world/datatower';
import { createDeck } from './world/deck';
import { createLandmarks } from './world/landmarks';
import { createStage } from './world/stage';
import { createOrbit, type OrbitApi } from '../showcase/orbit';
import { derivePalette, sampleScene, paletteOverrides } from '../showcase/palette';
import { createDarkEnvironment } from './world/env';
import { compileFor } from './warmup';
import {
  captureEnvironment,
  swapEnvironment,
  useEnvironment as applyEnvironment,
} from './world/capture';
import { bakeSunShadow, setDaylight, sunlit, SUN_DIR } from './daylight';
import { loadTextures } from './textures';
import type { FrameCtx, Part } from './types';

export interface FrameInfo {
  T: number;
  opacities: number[];
  active: number;
  shift: number;
}

export interface EngineCallbacks {
  progress?(p: number, label: string): void;
  ready?(): void;
  frame?(f: FrameInfo): void;
  hover?(h: HoverInfo | null): void;
  error?(e: Error): void;
}

export interface EngineHandle {
  scrollToSection(id: SectionId): void;
  /** Instantly place page and camera at timeline position T (no easing): for tests and deep links. */
  jumpTo(T: number): void;
  stats(): { fps: number; calls: number; triangles: number; tier: Tier };
  /** The orbit showcase round the car's stage (the projects section). */
  showcase: OrbitApi;
  /** The day/night brush: its outlines this frame, in page px, for the overlay to follow. */
  brush: Brush;
  /** Turn the scene between night (0) and day (1). It eases there like a fast sunrise; `instant` cuts. */
  setDay(d: number, instant?: boolean): void;
  /** A page is over the view: hold the last frame until it is gone (only the time of day still moves). */
  setCovered(on: boolean): void;
  dispose(): void;
}

const CITY_SEED = 20261211;

export interface EngineOptions {
  tier: Tier;
  /** May step the tier down when the frame rate says so. */
  auto: boolean;
  /** It starts by day: that light's reflections are needed from the first picture. */
  day?: boolean;
}

export async function createEngine(
  canvas: HTMLCanvasElement,
  opts: EngineOptions,
  cb: EngineCallbacks = {},
  signal?: AbortSignal,
): Promise<EngineHandle> {
  let tier = opts.tier;
  const { antialias, assets } = TIERS[tier]; // fixed from here on: a later step down keeps what is there
  const gl = canvas.getContext('webgl2', {
    antialias,
    powerPreference: 'high-performance',
    alpha: false,
    stencil: false,
  });
  if (!gl) throw new Error('WebGL 2 is not available');

  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor('#05040a');
  // Only the studio's downlight casts shadows, and nothing in the studio moves: render it once.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.info.autoReset = false; // count draw calls across all passes of a frame
  const dprFor = (t: Tier) => Math.min(window.devicePixelRatio || 1, TIERS[t].dpr);
  let dpr = dprFor(tier);
  renderer.setPixelRatio(dpr);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(shared.uFogColor.value.clone(), 0.0016);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.3, 20000);
  camera.position.set(90, 245, 300);

  const step = async (p: number, label: string) => {
    cb.progress?.(p, label);
    await nextFrame();
    if (signal?.aborted) {
      // Unmounted mid-build: free what exists so far and stop.
      scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      renderer.dispose();
      throw new DOMException('Engine build aborted', 'AbortError');
    }
  };

  // ---------- build ----------
  const parts: Part[] = [];
  await step(0.02, 'Waking the grid');
  await document.fonts.load('600 64px "Chakra Petch"').catch(() => undefined);
  await document.fonts.load('400 16px "IBM Plex Mono"').catch(() => undefined);

  // Photo textures load in the background while the city is generated.
  // Without `assets` (weak devices, data saver, phones) it keeps the procedural surfaces and skips the 2.6 MB.
  const texturesP = assets ? loadTextures(renderer) : Promise.resolve(null);
  const darkEnv = createDarkEnvironment(renderer);
  scene.environment = darkEnv;
  scene.environmentIntensity = 0.55;
  const hemi = new THREE.HemisphereLight('#3a2f6e', '#1a0b18', 0.55);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight('#8fa6ff', 0.35);
  moon.position.set(-400, 600, 500);
  scene.add(moon);

  const sky = createSky();
  parts.push(sky);
  await step(0.1, 'Painting the sky');

  // The building models, the studio tower, the sofa and the flying car. Without them (no `assets`, or a failed
  // download) the city builds its own shapes.
  const kit = assets
    ? await loadKit().catch((e) => {
        console.warn('Models unavailable, using generated buildings', e);
        return null;
      })
    : null;
  const city = createBuildings(CITY_SEED, 0.92, cameraCorridor(), kit);
  parts.push(city);
  await step(
    0.3,
    `Raising ${(city.object.children[0] as THREE.InstancedMesh).count + (city.placer?.placed.length ?? 0)} towers`,
  );

  const signs = createSigns(city.facades, city.roofSigns, CITY_SEED, city.placer);
  parts.push(signs, createScreens(city.facades, city.northFaces, CITY_SEED, city.placer));
  await step(0.42, 'Lighting the signs');

  const ground = createGround(tier);
  parts.push(ground);
  const rain = createRain(tier);
  parts.push(rain);
  await step(0.52, 'Wetting the streets');

  const traffic = createTraffic(tier, CITY_SEED, kit?.flyer);
  const street = createStreet(CITY_SEED);
  const train = createTrain();
  // A missing texture file must not take the scene down: fall back to the procedural look.
  const tex = await texturesP.catch((e) => {
    console.warn('Photo textures unavailable, using procedural surfaces', e);
    return null;
  });
  if (tex) {
    const u = ((city.object.children[0] as THREE.Mesh).material as THREE.ShaderMaterial).uniforms;
    const A = tex.facadePanels;
    const B = tex.facadeWall;
    u.uFacA.value = A.diff;
    u.uFacAn.value = A.nor;
    u.uFacAr.value = A.rough;
    u.uFacAInfo.value.set(A.size, 1 / A.lum, 0);
    u.uFacB.value = B.diff;
    u.uFacBn.value = B.nor;
    u.uFacBr.value = B.rough;
    u.uFacBInfo.value.set(B.size, 1 / B.lum, 0);
    const g = ((ground.object as THREE.Mesh).material as THREE.ShaderMaterial).uniforms;
    g.uAsph.value = tex.asphalt.diff;
    g.uAsphN.value = tex.asphalt.nor;
    g.uAsphR.value = tex.asphalt.rough;
    g.uAsphInfo.value.set(tex.asphalt.size, 1 / tex.asphalt.lum);
    g.uPave.value = tex.pavement.diff;
    g.uPaveN.value = tex.pavement.nor;
    g.uPaveR.value = tex.pavement.rough;
    g.uPaveInfo.value.set(tex.pavement.size, 1 / tex.pavement.lum);
  }
  const metro = createMetro(CITY_SEED, tex?.metal);
  parts.push(traffic, street, train, metro);
  await step(0.62, 'Starting the traffic');

  const atmosphere = createAtmosphere(city.roofs, city.blinkers, CITY_SEED);
  const car = createHeroCar();
  const tower = createDataTower();
  const deck = createDeck(kit?.sofa);
  const marks = createLandmarks();
  const stage = createStage();
  // the project cards ring the car's stage, their front toward the projects camera (rig key 5)
  const pIdx = SECTION_IDS.indexOf('projects');
  const orbit = createOrbit(
    car.anchor,
    new THREE.Vector3(PROJECTS_EYE.x, PROJECTS_EYE.y, PROJECTS_EYE.z),
    (T) => sectionOpacity(pIdx, T),
  );
  parts.push(atmosphere, car, tower, deck, marks, stage, orbit);
  await step(0.72, 'Placing landmarks');

  for (const p of parts) scene.add(p.object);
  for (const p of parts) p.setTier?.(tier);

  // Reflections of the real scene: one capture above the avenue for the city, one inside the
  // studio (its glass, floor and desk reflect the room and the skyline through the window).
  const buildingMat = (city.object.children[0] as THREE.Mesh).material as THREE.ShaderMaterial;

  // Day mode: the sun's shadows are baked once, the standard materials learn to read them, and everything that
  // reflects gets a second capture taken by day.
  for (const p of [city, metro, street, train, traffic, tower, marks]) sunlit(p.object);
  for (const p of [car, deck, orbit, stage]) sunlit(p.object, false);

  // Every material is complete now: build the programs, all at once, before anything is drawn with them. The captures
  // and the lens draw to textures; the low and phone tiers have no lens, so their view goes straight to the screen.
  await step(0.76, 'Compiling shaders');
  const offscreen = new THREE.WebGLRenderTarget(1, 1);
  const compile = (to: THREE.WebGLRenderTarget | null) =>
    compileFor(renderer, scene, camera, to, signal).catch(() => {
      /* only a head start: drawing compiles anything missed */
    });
  await Promise.all([compile(offscreen), !TIERS[tier].bloom && compile(null)]);
  await step(0.86, 'Catching reflections');
  const sunShadow = bakeSunShadow(
    renderer,
    scene,
    [city.object, metro.object, street.object, tower.object, deck.object, car.object],
    assets ? 4096 : 2048,
  );
  const NIGHT = {
    hemi: new THREE.Color('#3a2f6e'),
    ground: new THREE.Color('#1a0b18'),
    moon: new THREE.Color('#8fa6ff'),
    fogDensity: 0.0016,
  };
  const DAY = { hemi: new THREE.Color('#bcd4ee'), ground: new THREE.Color('#8d7b68') };
  const moonDir = new THREE.Vector3(-400, 600, 500).normalize();
  const lightWorld = (d: number) => {
    setDaylight(d);
    const fog = scene.fog as THREE.FogExp2;
    fog.color.copy(shared.uFogColor.value);
    fog.density = NIGHT.fogDensity + (0.0011 - NIGHT.fogDensity) * d;
    hemi.color.lerpColors(NIGHT.hemi, DAY.hemi, d);
    hemi.groundColor.lerpColors(NIGHT.ground, DAY.ground, d);
    hemi.intensity = 0.55 + 1.25 * d;
    // one directional light plays both: the moon at night, the sun by day (dimmest while it swings round)
    moon.position.copy(moonDir).lerp(SUN_DIR, d).multiplyScalar(1000);
    moon.color.lerpColors(
      NIGHT.moon,
      shared.uSunCol.value.clone().multiplyScalar(1 / Math.max(0.01, 1.9 * d)),
      Math.min(1, d * 2),
    );
    moon.intensity = 0.35 + 5.6 * d * d;
    for (const p of parts) p.day?.(d);
  };

  /** The reflections of one time of day, a piece at a time (each is about 1,000 draws). */
  function* capturing(night: boolean) {
    const city = captureEnvironment(renderer, scene, new THREE.Vector3(0, 55, -330), darkEnv, {
      hide: [rain.object],
      keepCube: (cube) =>
        ((night ? buildingMat.uniforms.uEnvCube : buildingMat.uniforms.uEnvDay).value = cube), // glass towers reflect the city
    });
    scene.environment = city;
    yield;
    const studio = captureEnvironment(renderer, scene, deck.probe, darkEnv, {
      near: 0.05,
      hide: [rain.object],
    });
    yield;
    // The hero car is mostly reflection: give it the plaza around it, captured at bumper height.
    const plaza = captureEnvironment(renderer, scene, car.anchor.clone().setY(1.2), darkEnv, {
      near: 0.2,
      hide: [rain.object, car.object, orbit.object],
      keepCube: (cube) => orbit.setEnvironment(cube, night), // the cards' glass reflects the plaza
    });
    yield;
    // the showcase's colours, from the scene round the ring (ScenePalette)
    const ringAt = car.anchor.clone().setY(2.6);
    const palette = derivePalette(
      sampleScene(renderer, scene, ringAt, stage.object, shared.uFogColor.value, [
        rain.object,
        orbit.object,
        car.object,
      ]),
      night ? paletteOverrides : { ...paletteOverrides, mode: 'day' },
      [COLORS.cyan, COLORS.magenta, COLORS.amber, COLORS.violet, COLORS.lime],
    );
    return { city, studio, plaza, palette };
  }
  type Reflections = ReturnType<typeof capturing> extends Generator<unknown, infer R> ? R : never;
  const captureAll = (night: boolean): Reflections => {
    const work = capturing(night);
    for (;;) {
      const r = work.next();
      if (r.done) return r.value;
    }
  };
  lightWorld(0);
  const envNight = captureAll(true);
  deck.setEnvironment(envNight.studio);
  applyEnvironment(car.object, envNight.plaza, 0.6);
  await step(0.9, 'Waiting for sunrise');
  // Day's reflections: now, or (light tiers starting by night) once the visitor has the picture and is resting.
  let envDay = envNight;
  let sunrise: ReturnType<typeof capturing> | null = capturing(false);
  /** The next piece of day's reflections. Only while it is night: it lights the world for day and puts it back. */
  const prepareDay = () => {
    if (!sunrise) return;
    lightWorld(1);
    const r = sunrise.next();
    lightWorld(0);
    scene.environment = envNight.city;
    if (!r.done) return;
    envDay = r.value;
    sunrise = null;
    darkEnv.dispose();
    orbit.setPalette(envNight.palette, envDay.palette);
  };
  if (assets || opts.day) while (sunrise) prepareDay();
  else orbit.setPalette(envNight.palette, envNight.palette);

  let day = 0;
  let dayTarget = 0;
  let envIsDay = false;
  const showWorld = (d: number) => {
    lightWorld(d);
    // Reflections change over halfway, when the day ones are still as faint as the night ones, then rise.
    const want = d > 0.5;
    if (want !== envIsDay) {
      envIsDay = want;
      const [to, from] = want ? [envDay, envNight] : [envNight, envDay];
      scene.environment = to.city;
      swapEnvironment(scene, from.studio, to.studio);
      swapEnvironment(scene, from.plaza, to.plaza);
    }
    scene.environmentIntensity = 0.55 * (want ? 0.15 + 0.95 * smoothstep(0.5, 1, d) : 1);
  };
  let paletteIsDay = false;
  const applyDay = () => {
    showWorld(day);
    if (envIsDay !== paletteIsDay) {
      paletteIsDay = envIsDay;
      orbit.setPalette(
        ...(envIsDay
          ? ([envDay.palette, envNight.palette] as const)
          : ([envNight.palette, envDay.palette] as const)),
      );
    }
    post.setDay(day);
  };

  const rig = new CameraRig();
  rig.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const post = new Post(renderer, scene, camera);
  post.setTier(tier);

  // ---------- the day/night brush ----------
  const ctx: FrameCtx = { dt: 0, t: 0, camera, street: 0, scroll: 0 };
  const brush = new Brush();
  brush.plain = rig.reducedMotion;
  const rainAt = (d: number) => (0.36 + 0.14 * ctx.street) * Math.max(0, 1 - d * 1.4); // the rain clears before noon
  post.brush.flip = (area) => {
    const d = area ? 1 - day : day;
    showWorld(d);
    rain.setIntensity(rainAt(d));
    orbit.flip(area !== null);
    ground.only(area);
  };

  const m = SITES.monolith;
  const targets: Target[] = [
    {
      id: 'monolith',
      label: 'Experience log',
      section: 'about',
      volume: new THREE.Box3(
        new THREE.Vector3(m.x - m.w / 2 - 3, 110, m.z - 18),
        new THREE.Vector3(m.x - m.w / 2, 190, m.z + 18),
      ),
      setHover: (v) => marks.holos.about.forEach((h) => h.setHover(v)),
    },
    {
      id: 'car',
      label: 'Projects — the race car',
      section: 'projects',
      volume: new THREE.Sphere(car.anchor, 2.2),
    },
    {
      id: 'tower',
      label: 'Skills — the circuit tower',
      section: 'skills',
      volume: new THREE.Box3(
        new THREE.Vector3(SITES.datatower.x - 20, 0, SITES.datatower.z - 20),
        new THREE.Vector3(SITES.datatower.x + 20, 250, SITES.datatower.z + 20),
      ),
      setHover: (v) => tower.setHover(v),
    },
    {
      id: 'deck',
      label: 'Contact — the studio',
      section: 'contact',
      volume: new THREE.Sphere(deck.anchor, 1.1),
      setHover: (v) => deck.setHover(v),
    },
    {
      id: 'moon',
      label: 'The moons — back to the top',
      section: 'hero',
      volume: new THREE.Sphere(new THREE.Vector3(SITES.moon.x, SITES.moon.y, SITES.moon.z), 650),
    },
  ];
  const picker = new Picker(targets);

  // ---------- sizing ----------
  let W = 1;
  let H = 1;
  let owed = 0; // frames still to draw although the city is covered: a resize wipes the canvas
  const resize = () => {
    owed = 12;
    W = Math.max(1, canvas.clientWidth);
    H = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    post.setSize(W, H);
    const pr = renderer.getPixelRatio();
    ground.resize(W * pr, H * pr);
    orbit.setSize(W, H, pr);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  // ---------- first picture ----------
  rig.apply(camera, 0, 0, W, H, 0);
  await step(0.94, 'Warming the lens');
  if (TIERS[tier].bloom && matchMedia('(any-hover: hover) and (any-pointer: fine)').matches) {
    // the brush's first frame too, so that the first stroke doesn't stutter
    brush.move(W / 2, H / 2);
    brush.update(0.1, W, H);
    post.brush.set(brush, W, H);
  }
  post.render(scene, camera, 0, 0);
  brush.lift();
  await step(1, 'Ready');

  // ---------- input ----------
  const onMove = (e: PointerEvent) => {
    const overUi = !!(e.target as Element | null)?.closest?.('[data-ui]');
    rig.setPointer((e.clientX / W) * 2 - 1, -((e.clientY / H) * 2 - 1));
    // over a project card the showcase has the pointer (no landmark hover under it)
    const overCard = !overUi && orbit.api.hit(e.clientX, e.clientY) !== null;
    if (overCard) canvas.style.cursor = 'pointer';
    else if (canvas.style.cursor === 'pointer' && !picker.current) canvas.style.cursor = '';
    if (e.pointerType === 'mouse') {
      // it needs the lens passes; what is being typed, the open menu and the pages over the city stay as they are
      if (
        !TIERS[tier].bloom ||
        document.documentElement.matches('.work-open, .about-open') ||
        (e.target as Element | null)?.closest?.('input, textarea, select, .metro[data-open="true"]')
      )
        brush.lift();
      else brush.move(e.clientX, e.clientY);
      picker.move(e.clientX, e.clientY, W, H, overUi || overCard);
    }
  };
  const onLeave = () => {
    picker.leave();
    brush.lift();
    rig.setPointer(0, 0);
  };
  const onClick = (e: MouseEvent) => {
    if ((e.target as Element | null)?.closest?.('[data-ui]')) return;
    if (orbit.api.presence > 0.5 && orbit.api.hit(e.clientX, e.clientY)) return; // the showcase handles it
    const c = picker.current;
    if (c) scrollToSection(c.section);
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerleave', onLeave);
  window.addEventListener('click', onClick);

  const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const scrollToSection = (id: SectionId) => {
    const i = SECTION_IDS.indexOf(id);
    const T = sectionAnchor(i);
    window.scrollTo({
      top: (T / TOTAL) * maxScroll(),
      behavior: rig.reducedMotion ? 'auto' : 'smooth',
    });
  };

  // ---------- quality ----------
  const setTier = (next: Tier) => {
    tier = next;
    for (const p of parts) p.setTier?.(tier);
    post.setTier(tier);
    if (!TIERS[tier].bloom) brush.lift();
    dpr = dprFor(tier);
    resize(); // the pixel ratio goes with the tier
  };
  // the first seconds still upload textures, so they say nothing about the steady rate
  const newProbe = () => createFpsProbe({ window: 3, warmup: 2 });
  let probe = opts.auto && downgrade(tier) !== tier ? newProbe() : null;
  const { minDpr } = TIERS[tier];
  const sharpness = minDpr ? createSharpness({ max: dpr, min: minDpr }) : null;

  // The browser can take the context away (a driver reset, too many tabs): the page goes on without 3D.
  const onLost = (e: Event) => {
    e.preventDefault();
    cb.error?.(new Error('The graphics context was lost'));
  };
  canvas.addEventListener('webglcontextlost', onLost);

  // ---------- loop ----------
  // where the page is by now: a visitor may have gone on without waiting for the city
  let current = clamp(window.scrollY / maxScroll()) * TOTAL;
  let last = performance.now();
  let elapsed = 0;
  let paused = false;
  let covered = false;
  let disposed = false;
  const prevPos = new THREE.Vector3().copy(camera.position);
  let rush = 0;
  const opacities = SECTION_IDS.map(() => 0);
  let resting = 0; // seconds the page has stood still
  let fps = 60;
  let fpsAcc = 0;
  let fpsN = 0;

  const onVis = () => {
    paused = document.hidden;
    last = performance.now();
  };
  document.addEventListener('visibilitychange', onVis);

  const moonWorld = new THREE.Vector3(SITES.moon.x, SITES.moon.y, SITES.moon.z);
  const sunNdc = new THREE.Vector3();

  const frame = () => {
    const now = performance.now();
    const real = (now - last) / 1000;
    let dt = Math.min(real, 1 / 20);
    last = now;
    // a covered city still turns to day or night, and redraws itself after a resize
    if (paused || (covered && day === dayTarget && owed === 0 && !brush.active)) return;
    if (owed > 0) owed--;
    if (dt <= 0) dt = 1 / 60;
    elapsed += dt;
    // a gap this long is a stall or a page that covered the city, not a frame
    if (probe && real < 0.5 && probe.feed(real) !== 'pending') {
      const slow = probe.feed(real) === 'downgrade';
      const next = downgrade(tier);
      probe = slow && next !== 'low' ? newProbe() : null;
      // the low tier draws straight to the screen, which takes other programs: go over once they are built
      if (slow && next === 'low') void compile(null).then(() => disposed || setTier(next));
      else if (slow) setTier(next);
    }

    const sharper = !sunrise && real < 0.5 ? sharpness?.feed(real) : null;
    if (sharper) {
      dpr = sharper;
      resize();
    }

    fpsAcc += dt;
    fpsN++;
    if (fpsAcc > 0.5) {
      fps = fpsN / fpsAcc;
      fpsAcc = 0;
      fpsN = 0;
    }

    // Scroll → timeline, with weight: the camera eases after the page, never jumps.
    const target = clamp(window.scrollY / maxScroll()) * TOTAL;
    current = rig.reducedMotion ? target : flyStep(current, target, dt);
    resting = current === target ? resting + dt : 0;
    if (sunrise && resting > 1.5) {
      prepareDay();
      resting = 1; // half a second between the pieces
    }

    shared.uTime.value = elapsed;
    rig.apply(camera, current, dt, W, H, elapsed);
    camera.updateMatrixWorld();

    // A jump (rail click from far away, deep link) is a cut, not a flight: no speed blur for it.
    const moved = camera.position.distanceTo(prevPos);
    const speed = moved > 60 ? 0 : moved / dt;
    prevPos.copy(camera.position);
    rush += (clamp((speed - 25) / 120) - rush) * damp(4, dt);

    ctx.dt = dt;
    ctx.t = elapsed;
    ctx.street = 1 - smoothstep(10, 70, camera.position.y);
    ctx.scroll = current;
    if (day !== dayTarget) {
      day += (dayTarget - day) * (rig.reducedMotion ? 1 : damp(2.6, dt));
      if (Math.abs(dayTarget - day) < 0.002) day = dayTarget;
      applyDay();
    }
    rain.setIntensity(rainAt(day));
    brush.update(dt, W, H);
    post.brush.set(brush, W, H);
    orbit.brushed = brush.active;
    for (const p of parts) p.update?.(ctx);
    post.setStreet(ctx.street);
    // Contact shadows where it shows: inside the studio (fine) and at street level (broad).
    const inStudio = 1 - smoothstep(6, 14, camera.position.distanceTo(deck.anchor));
    post.setAO(Math.max(inStudio, ctx.street * 0.8), inStudio > 0.5 ? 0.45 : 2.2);
    sunNdc.copy(moonWorld).project(camera);
    const onScreen =
      sunNdc.z < 1 ? 1 - smoothstep(0.7, 1.5, Math.max(Math.abs(sunNdc.x), Math.abs(sunNdc.y))) : 0;
    post.setSun((sunNdc.x + 1) / 2, (sunNdc.y + 1) / 2, onScreen * (1 - 0.8 * ctx.street));

    if (picker.update(camera, dt)) {
      const info = picker.info();
      canvas.style.cursor = info ? 'pointer' : '';
      cb.hover?.(info);
    } else if (picker.current) cb.hover?.(picker.info());

    renderer.info.reset();
    post.render(scene, camera, elapsed, rig.reducedMotion ? 0 : rush);

    const active = readSections(current, opacities);
    cb.frame?.({ T: current, opacities, active, shift: rig.shift });
  };

  renderer.setAnimationLoop(frame);
  cb.ready?.();

  return {
    scrollToSection,
    jumpTo(T) {
      current = clamp(T / TOTAL) * TOTAL;
      window.scrollTo({ top: (current / TOTAL) * maxScroll(), behavior: 'auto' });
    },
    showcase: orbit.api,
    brush,
    setDay(d, instant) {
      dayTarget = d < 0.003 ? 0 : d > 0.997 ? 1 : d; // the knob's spring settles a hair off its ends
      if (dayTarget > 0) while (sunrise) prepareDay(); // asked for before it was ready
      if (!instant) return;
      day = dayTarget;
      applyDay();
    },
    setCovered(on) {
      covered = on;
    },
    stats: () => ({
      fps,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      tier,
    }),
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      canvas.removeEventListener('webglcontextlost', onLost);
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('click', onClick);
      document.removeEventListener('visibilitychange', onVis);
      for (const p of parts) p.dispose?.();
      const mats = new Set<THREE.Material>();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material;
        if (Array.isArray(mat)) mat.forEach((x) => mats.add(x));
        else if (mat) mats.add(mat);
      });
      mats.forEach((mt) => {
        for (const v of Object.values(mt as unknown as Record<string, unknown>))
          if (v instanceof THREE.Texture) v.dispose();
        mt.dispose();
      });
      if (sunrise) darkEnv.dispose();
      for (const s of new Set([envNight, envDay]))
        for (const t of [s.city, s.studio, s.plaza]) t.dispose();
      sunShadow.depthTexture?.dispose();
      sunShadow.dispose();
      offscreen.dispose();
      post.dispose();
      renderer.dispose();
    },
  };
}
