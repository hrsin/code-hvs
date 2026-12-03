/**
 * A SceneHandle that renders nothing: used for the `off` tier, when WebGL is unavailable and
 * after dispose. Keeping the same shape means the UI never branches on "is there a scene?".
 */
import { createEmitter, type Emitter } from '@core/utils/emitter';
import type { QualityTier, SceneEvents, SceneHandle } from './types';

export function createInertHandle(
  tier: QualityTier = 'off',
  emitter: Emitter<SceneEvents> = createEmitter<SceneEvents>(),
): SceneHandle {
  return {
    setWaypoint: () => Promise.resolve(),
    scrubPath: () => {},
    setTheme: () => false,
    highlight: () => {},
    setQuality: () => {},
    getQuality: () => tier,
    on: (event, cb) => emitter.on(event, cb),
    pause: () => {},
    resume: () => {},
    stats: () => ({
      fps: 0,
      tier,
      geometries: 0,
      textures: 0,
      programs: 0,
      calls: 0,
      triangles: 0,
    }),
    dispose: () => emitter.clear(),
  };
}
