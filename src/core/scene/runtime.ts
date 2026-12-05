/**
 * Assembles the engine-backed SceneHandle: engine + theme + content + (later tasks) rig,
 * quality, loader, interaction and post-processing. `api.ts` stays a thin, documented facade.
 */
import { createEmitter } from '@core/utils/emitter';
import { devWarn } from '@core/utils/env';
import { createLookInput } from './cameraInput';
import { createCameraRig } from './cameraRig';
import { readBrowserOverride, readSignals } from './deviceSignals';
import { createEngine, type Engine, type EngineOptions } from './engine';
import { createInertHandle } from './inertHandle';
import { createHoverGlow } from './hoverGlow';
import { createInteraction } from './interaction';
import { createPostFx, type PostFx } from './postfx';
import { createAssetLoader, type AssetLoader, type AssetLoaderOptions } from './loader';
import {
  createFpsProbe,
  downgrade,
  resolveTier,
  TIER_CONFIG,
  type DeviceSignals,
  type FpsProbe,
} from './quality';
import { createThemeTween, DEFAULT_THEME, resolveTheme } from './themes';
import type {
  QualityTier,
  SceneEvents,
  SceneHandle,
  SceneOptions,
  SceneTheme,
  WaypointName,
} from './types';
import { frameWaypoint, layoutFor } from './framing';
import { getWaypoint, LANDING_PATH } from './waypoints';
import { createWorld } from './world';

/** Default theme blend; long enough to read as a mood change, short enough to not feel laggy. */
const THEME_BLEND_MS = 1200;

export interface RuntimeDeps {
  /** Injected in tests. */
  createRenderer?: EngineOptions['createRenderer'];
  signals?: () => DeviceSignals;
  /** Tests skip the composer (it needs a real WebGL context). */
  postfx?: boolean;
  createLoader?: (renderer: Engine['renderer'], opts: AssetLoaderOptions) => AssetLoader;
  override?: () => QualityTier | null;
}

export function mountScene(
  canvas: HTMLCanvasElement,
  options: SceneOptions,
  deps: RuntimeDeps = {},
): SceneHandle {
  const events = createEmitter<SceneEvents>();
  const fail = (code: SceneEvents['error']['code'], message: string, cause?: unknown) =>
    queueMicrotask(() => events.emit('error', { code, message, cause }));

  const decision = resolveTier(
    options.quality ?? 'auto',
    (deps.override ?? readBrowserOverride)(),
    deps.signals ?? readSignals,
  );
  let tier: QualityTier = decision.tier;
  if (decision.unsupported) fail('webgl-unsupported', 'WebGL2 is unavailable');
  if (tier === 'off') return createInertHandle('off', events);
  const initial = TIER_CONFIG[tier];

  let engine: Engine;
  try {
    engine = createEngine(canvas, {
      antialias: initial.antialias,
      maxDpr: initial.maxDpr,
      createRenderer: deps.createRenderer,
      onContextLost: () => events.emit('contextLost', {}),
      onContextRestored: () => events.emit('contextRestored', {}),
    });
  } catch (cause) {
    fail('webgl-unsupported', 'WebGL2 is unavailable', cause);
    return createInertHandle('off', events);
  }

  const themeSwitcher = options.flags?.sceneThemeSwitcher ?? false;
  let theme: SceneTheme =
    (options.theme && resolveTheme(options.theme, themeSwitcher)) || DEFAULT_THEME;
  const themeTween = createThemeTween(theme);
  const loader = (deps.createLoader ?? createAssetLoader)(engine.renderer, {
    decoderPath: options.decoderPath,
    onProgress: (value) => events.emit('progress', { value }),
    onError: (url, cause) =>
      events.emit('error', { code: 'asset', message: `Failed to load ${url}`, cause }),
  });
  const postfx: PostFx | null = deps.postfx === false ? null : createPostFx(engine);
  postfx?.apply(TIER_CONFIG[tier as Exclude<QualityTier, 'off'>], theme);
  const interaction = createInteraction({
    camera: engine.camera,
    canvas,
    onHover: (e) => events.emit('objectHover', e),
    onClick: (info) => events.emit('objectClick', info),
    setCursor: options.setCursor,
    onTarget: (objects) => glow.setTarget(objects),
  });
  engine.renderer.toneMappingExposure = theme.exposure;
  const reducedMotion = options.reducedMotion ?? false;
  const glow = createHoverGlow(theme, reducedMotion);
  const world = createWorld({
    scene: engine.scene,
    camera: engine.camera,
    theme,
    tier: initial,
    loader,
    interaction,
    data: options.data ?? { billboards: [] },
    flags: options.flags ?? {},
    reducedMotion,
  });
  // Waypoints are framed for the canvas aspect (text-safe composition, framing.ts).
  const framed = (name: WaypointName) => frameWaypoint(getWaypoint(name), engine.camera.aspect);
  const rig = createCameraRig(engine.camera, {
    start: framed(options.waypoint ?? 'hero'),
    reducedMotion,
    input: createLookInput({ reducedMotion, gyro: options.flags?.gyro ?? false }),
  });
  rig.update(0, 0); // place the camera before the first frame
  let waypoint: { name: WaypointName | null; flight: Promise<void> } = {
    name: options.waypoint ?? 'hero',
    flight: Promise.resolve(),
  };
  // Re-frame on resize once the camera is parked (a flight in progress keeps its aim; the
  // next resize or navigation corrects it). Every resize, not only layout flips, since the
  // focus offset depends on the exact aspect.
  let flying = false;
  const track = (flight: Promise<void>) => {
    flying = true;
    void flight.then(() => (flying = waypoint.flight !== flight));
    return flight;
  };
  let lastLayout = layoutFor(engine.camera.aspect);
  engine.onResize(() => {
    const layout = layoutFor(engine.camera.aspect);
    if (waypoint.name && (!flying || layout !== lastLayout)) {
      waypoint = {
        name: waypoint.name,
        flight: track(rig.flyTo(framed(waypoint.name), { instant: true })),
      };
    }
    lastLayout = layout;
  });

  const applyTheme = (next: SceneTheme) => {
    theme = next;
    world.applyTheme(next);
    glow.applyTheme(next);
    if (tier !== 'off') postfx?.apply(TIER_CONFIG[tier], next);
    engine.renderer.toneMappingExposure = next.exposure;
  };

  const applyTier = (next: QualityTier, reason: 'set' | 'probe') => {
    if (next === tier) return;
    tier = next;
    if (next === 'off') engine.pause('tier-off');
    else {
      engine.resume('tier-off');
      engine.setMaxDpr(TIER_CONFIG[next].maxDpr);
      world.setTier(TIER_CONFIG[next]);
      postfx?.apply(TIER_CONFIG[next], theme);
    }
    events.emit('tier', { tier, reason });
  };

  // The probe starts after `ready`, so loading and shader compiles never count against the device.
  let probe: FpsProbe | null = null;
  let fps = 60;
  engine.onFrame((dt, elapsed) => {
    if (dt > 0) fps += (1 / dt - fps) * 0.05;
    if (probe && probe.feed(dt) !== 'pending') {
      const verdict = probe.feed(0);
      probe = null;
      if (verdict === 'downgrade') applyTier(downgrade(tier), 'probe');
    }
    const blended = themeTween.update(dt);
    if (blended) applyTheme(blended);
    rig.update(dt, elapsed);
    interaction.update();
    world.update(dt, elapsed);
    glow.update(dt);
    if (postfx?.enabled()) postfx.setLens(world.lens(engine.camera.aspect), engine.camera.aspect);
  });

  let disposed = false;
  // Ready = assets settled + shaders compiled + one frame rendered with them.
  // No frame is drawn until the shaders are compiled: a frame drawn earlier compiles every
  // program synchronously inside that one render (a ~0.4 s long task, measured on a real GPU).
  engine.pause('compiling');
  void (async () => {
    // Parts register their assets with the loader as they are built, so build first.
    if (!(await world.built) || disposed) return;
    await loader.settled();
    if (disposed) return;
    // The composer's variants first (that is what the first frame draws on post tiers); the
    // loader's pass then covers on-screen variants and reports the bar's last 15%.
    if (postfx?.enabled()) await postfx.prepare().catch(() => {});
    if (disposed) return;
    await loader.compile(engine.scene, engine.camera);
    if (disposed) return;
    engine.resume('compiling');
    let frames = 0;
    const off = engine.onFrame(() => {
      if (++frames < 2) return; // the previous frame has now been drawn
      off();
      events.emit('ready', { tier });
      if (decision.auto) probe = createFpsProbe();
    });
  })();

  return {
    setWaypoint(name, opts) {
      if (disposed) return Promise.resolve();
      // Same destination again (adapters call this on several router events): keep the flight.
      if (name === waypoint.name && !opts?.instant) return waypoint.flight;
      const flight = track(rig.flyTo(framed(name), opts));
      waypoint = { name, flight };
      return flight;
    },
    scrubPath(progress, path = LANDING_PATH) {
      if (disposed) return;
      waypoint = { name: null, flight: Promise.resolve() };
      rig.scrubPath(progress, path.map(framed));
    },
    highlight(ids) {
      if (disposed) return;
      interaction.highlight(ids === null ? [] : typeof ids === 'string' ? [ids] : ids);
    },
    setTheme(next, opts) {
      if (disposed) return false;
      const resolved = resolveTheme(next, themeSwitcher);
      if (!resolved) {
        devWarn('setTheme: unknown theme or sceneThemeSwitcher flag off', next);
        return false;
      }
      const instant = reducedMotion || opts?.instant;
      themeTween.to(resolved, instant ? 0 : (opts?.duration ?? THEME_BLEND_MS));
      if (instant) applyTheme(themeTween.update(0) ?? resolved);
      return true;
    },
    setQuality(next) {
      probe = null; // an explicit choice ends automatic tuning
      applyTier(next, 'set');
    },
    getQuality: () => tier,
    on: (event, cb) => events.on(event, cb),
    pause: () => engine.pause('manual'),
    resume: () => engine.resume('manual'),
    stats() {
      const { memory, render, programs } = engine.renderer.info;
      return {
        fps: Math.round(fps),
        tier,
        geometries: memory.geometries,
        textures: memory.textures,
        programs: programs?.length ?? 0,
        calls: render.calls,
        triangles: render.triangles,
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      rig.dispose();
      interaction.dispose();
      glow.dispose();
      postfx?.dispose();
      world.dispose();
      loader.dispose();
      const left = engine.dispose();
      if (left.geometries || left.textures) devWarn('scene dispose left GPU resources', left);
      events.emit('disposed', left);
      events.clear();
    },
  };
}
