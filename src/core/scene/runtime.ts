/**
 * Assembles the engine-backed SceneHandle: engine + theme + content + (later tasks) rig,
 * quality, loader, interaction and post-processing. `api.ts` stays a thin, documented facade.
 */
import { createEmitter } from '@core/utils/emitter';
import { devWarn } from '@core/utils/env';
import { createLookInput } from './cameraInput';
import { createCameraRig } from './cameraRig';
import { createEngine, type Engine, type EngineOptions } from './engine';
import { createInertHandle } from './inertHandle';
import { createTestScene } from './testScene';
import { testTheme } from './themes/testTheme';
import type { QualityTier, SceneEvents, SceneHandle, SceneOptions, SceneTheme } from './types';
import { getWaypoint, LANDING_PATH } from './waypoints';

export interface RuntimeDeps {
  /** Injected in tests. */
  createRenderer?: EngineOptions['createRenderer'];
}

export function mountScene(
  canvas: HTMLCanvasElement,
  options: SceneOptions,
  deps: RuntimeDeps = {},
): SceneHandle {
  const events = createEmitter<SceneEvents>();
  const fail = (code: SceneEvents['error']['code'], message: string, cause?: unknown) =>
    queueMicrotask(() => events.emit('error', { code, message, cause }));

  let tier: QualityTier = options.quality && options.quality !== 'auto' ? options.quality : 'high';
  if (tier === 'off') return createInertHandle('off', events);

  let engine: Engine;
  try {
    engine = createEngine(canvas, {
      antialias: tier === 'high',
      maxDpr: tier === 'high' ? 2 : tier === 'medium' ? 1.5 : 1,
      createRenderer: deps.createRenderer,
      onContextLost: () => events.emit('contextLost', {}),
      onContextRestored: () => events.emit('contextRestored', {}),
    });
  } catch (cause) {
    fail('webgl-unsupported', 'WebGL2 is unavailable', cause);
    return createInertHandle('off', events);
  }

  let theme: SceneTheme = options.theme ?? testTheme;
  const content = createTestScene(engine.scene, theme);
  engine.renderer.toneMappingExposure = theme.exposure;
  const reducedMotion = options.reducedMotion ?? false;
  const rig = createCameraRig(engine.camera, {
    start: getWaypoint(options.waypoint ?? 'hero'),
    reducedMotion,
    input: createLookInput({ reducedMotion, gyro: options.flags?.gyro ?? false }),
  });
  rig.update(0, 0); // place the camera before the first frame

  let fps = 60;
  engine.onFrame((dt, elapsed) => {
    if (dt > 0) fps += (1 / dt - fps) * 0.05;
    rig.update(dt, elapsed);
    content.update(dt, elapsed);
  });

  let disposed = false;
  queueMicrotask(() => {
    if (disposed) return;
    events.emit('progress', { value: 1 });
    events.emit('ready', { tier });
  });

  return {
    setWaypoint: (name, opts) =>
      disposed ? Promise.resolve() : rig.flyTo(getWaypoint(name), opts),
    scrubPath(progress, path = LANDING_PATH) {
      if (!disposed) rig.scrubPath(progress, path.map(getWaypoint));
    },
    setTheme(next) {
      theme = next;
      content.applyTheme(next);
      engine.renderer.toneMappingExposure = next.exposure;
    },
    setQuality(next) {
      tier = next;
      events.emit('tier', { tier, reason: 'set' });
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
      const left = engine.dispose();
      if (left.geometries || left.textures) devWarn('scene dispose left GPU resources', left);
      events.emit('disposed', left);
      events.clear();
    },
  };
}
