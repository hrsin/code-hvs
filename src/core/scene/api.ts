/**
 * # Scene engine: public API
 *
 * The only module a UI adapter imports from the engine (types come from `./types`, which has no
 * three.js dependency). Load it with a dynamic `import()` after first paint so three.js never
 * blocks LCP.
 *
 * ```ts
 * const scene = createScene(canvas, { reducedMotion, setCursor });
 * scene.on('progress', ({ value }) => bar.set(value));
 * scene.on('ready', () => reveal());
 * scene.on('objectClick', ({ route }) => route && navigate(route));
 * scene.on('error', () => showFallback());
 * await scene.setWaypoint('projects');      // flies over --dur-cinematic, or cuts (reduced motion)
 * scene.scrubPath(0.4);                      // scroll-driven dolly through the landing waypoints
 * scene.dispose();                           // releases every GPU resource and listener
 * ```
 *
 * ## Lifecycle
 * - `createScene` is synchronous and never throws. If WebGL2 is unavailable or the tier resolves
 *   to `off`, it returns an inert handle and emits `error` (`webgl-unsupported`) on the next
 *   microtask, so listeners attached right after the call still receive it.
 * - Loading emits `progress` (0–1, monotonic, weighted assets + shader compile), then `ready`.
 * - The loop pauses itself while the tab is hidden; `pause()` / `resume()` add a manual hold
 *   (e.g. when a full-screen overlay covers the canvas).
 * - On `webglcontextlost` the engine emits `contextLost`; the UI shows the fallback image until
 *   `contextRestored`.
 * - `dispose()` is idempotent. After it, every method is a no-op.
 *
 * ## Events
 * `progress`, `ready`, `objectHover`, `objectClick`, `tier`, `contextLost`, `contextRestored`,
 * `error`. Payloads: see `SceneEvents` in `./types`.
 *
 * ## Portability
 * Framework-free: it needs only a `<canvas>` and the DOM. The cursor is reached through the
 * `setCursor` callback and navigation through `objectClick`, so core never touches UI modules.
 */
import { createInertHandle } from './inertHandle';
import type { SceneHandle, SceneOptions } from './types';

export type * from './types';

/** Create (and start) the scene on `canvas`. See the module comment for the contract. */
export function createScene(canvas: HTMLCanvasElement, options: SceneOptions = {}): SceneHandle {
  void canvas;
  void options;
  // TODO(phase-05/T2): replace with the engine-backed handle.
  return createInertHandle('off');
}
