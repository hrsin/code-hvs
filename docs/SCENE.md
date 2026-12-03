# SCENE: the 3D engine (`src/core/scene/`)

Vanilla three.js with **zero framework imports** (ESLint-enforced). The UI reaches it through one
function, `createScene`, loaded with a dynamic `import()` after first paint. Decisions: ADR-013
(contract, camera rig), ADR-014 (post-processing), ADR-015 (UI adapter, bundle, decoders).

## Module map

```
src/ui/layout/SceneCanvas.astro ─┐   persisted root (+ fallback still, "3D off" note, HUD tooltip)
src/ui/lib/scene.ts ─────────────┤   Astro adapter: lazy import, router events, navigate(), cursor, boot progress
                                 ▼
api.ts  createScene(canvas, options) → SceneHandle          (types.ts: the contract, three-free)
 └─ runtime.ts  assembles the pieces below
     ├─ engine.ts        renderer (WebGL2, sRGB, ACES), one setAnimationLoop loop, resize + DPR cap,
     │                   visibility / manual / context-loss pauses, dispose() with a leak report
     ├─ quality.ts       tiers, detection, ?quality= override, FPS probe   (deviceSignals.ts reads the browser)
     ├─ cameraRig.ts     base pose (GSAP flyTo, CatmullRom scrubPath) + damped look
     │   ├─ cameraInput.ts  mouse, touch drag + idle drift, gyro (flag)
     │   └─ cameraMath.ts   pure maths (unit-tested)
     ├─ waypoints.ts     named poses (data) ── routes.ts  route → waypoint (three-free)
     ├─ loader.ts        glTF + Meshopt + Draco, KTX2, textures; weighted byte progress + compile
     ├─ interaction.ts   registered raycast targets → objectHover / objectClick
     ├─ postfx.ts        EffectComposer: selective bloom, vignette, grain, CA   (shaders/finalFx.ts)
     ├─ themes/          colours, fog, lights, post strengths (testTheme now; neonMegacity in phase 06)
     ├─ testScene.ts     phase-05 proof scene (grid, emissive boxes, beacon); replaced in phase 06
     └─ inertHandle.ts   the same SceneHandle that renders nothing (off / unsupported / disposed)
```

## API

```ts
const scene = createScene(canvas, {
  theme,            // SceneTheme (default: testTheme)
  quality,          // 'auto' (default) | 'high' | 'medium' | 'low' | 'off'
  reducedMotion,    // static camera, instant cuts
  waypoint,         // start pose, default 'hero'
  flags: { gyro },  // feature flags the engine reads
  setCursor,        // (state: 'target' | null) => void
  decoderPath,      // optional override for draco/ and basis/ decoder folders
});
scene.setWaypoint('projects', { duration, ease, instant }); // Promise; idempotent per destination
scene.scrubPath(0.4 /*, path = LANDING_PATH */);            // scroll dolly (phase 07)
scene.setTheme(theme); scene.setQuality('low'); scene.getQuality();
scene.pause(); scene.resume(); scene.stats(); scene.dispose();
const off = scene.on('objectClick', ({ id, label, route }) => {});
```

`createScene` never throws. Without WebGL2, or when the tier is `off`, it returns an inert
handle; `error` (`webgl-unsupported`) is emitted on the next microtask for the missing-WebGL case.

## Events

| Event | Payload | When |
|---|---|---|
| `progress` | `{ value }` 0–1, monotonic | assets (85 %, by expected KB) + shader compile (15 %) |
| `ready` | `{ tier }` | assets settled, shaders compiled, one frame drawn |
| `objectHover` | `{ object \| null, x, y }` | pointer over/off a registered object; `x, y` = viewport px of the hit |
| `objectClick` | `{ id, label, route? }` | click/tap on a registered object (not over DOM controls) |
| `tier` | `{ tier, reason: 'set' \| 'probe' }` | `setQuality`, or the FPS probe stepped down |
| `contextLost` / `contextRestored` | `{}` | WebGL context events (the UI shows the fallback in between) |
| `error` | `{ code, message, cause? }` | `webgl-unsupported`, `context-lost`, `asset` (non-fatal), `internal` |
| `disposed` | `{ geometries, textures }` | last event: GPU resources still counted after release (0 = no leak) |

## Waypoints

`hero`, `projects`, `experience`, `skills`, `contact`, `lab`, `notFound` in `waypoints.ts`
(`position`, `target`, `fov`). `routeToWaypoint(path)` maps `/` → hero, `/projects/**` → projects,
`/experience`, `/skills`, `/contact`, `/lab/**`, and anything else → `notFound`.
`LANDING_PATH` = hero → projects → experience → skills → contact (the scroll dolly). The current
values frame the test scene; phase 06 retunes them to the real props.

Camera feel (Brief §7.2): yaw ±12°, pitch ±6°, parallax ±0.3 units, damping `1 − e^(−3.71·dt)`
(= 0.06 per frame at 60 fps). Flights take `--dur-cinematic` (900 ms) with the `in-out` token ease.
Reduced motion: no look, drift or parallax; `setWaypoint` cuts instantly and the adapter hides the
cut with `fadeCut`; `scrubPath` snaps to the nearest waypoint.

## Quality tiers

| Tier | DPR cap | MSAA | Post | CA | Particles | Shadows | Skyline |
|---|---|---|---|---|---|---|---|
| high | 2 | ✓ | bloom + grain + vignette | ✓ | 1.0 | ✓ | animated |
| medium | 1.5 | – | bloom + grain + vignette | – | 0.5 | – | animated |
| low | 1 | – | none | – | 0.2 | – | static |
| off | no canvas; fallback still + "3D off" | | | | | | |

Detection: no WebGL2 → off; `saveData` or a weak/software GPU string → low; ≤ 2 cores or ≤ 2 GB
→ low; ≤ 4 cores, ≤ 4 GB, touch-only or reduced motion → medium; else high. An auto tier runs a
2 s FPS probe after `ready` (0.5 s warm-up) and steps down one tier if the average is below 45
(never automatically to `off`). Override: `?quality=high|medium|low|off` (remembered in
`localStorage['hvs:quality']`; `?quality=auto` forgets it). MSAA is fixed when the renderer is
created; DPR and post follow `setQuality` live.

## How to add a prop (phase 06 onwards)

1. Create `src/core/scene/props/<id>.ts` (one file per prop; ids are the `sceneProp` enum in
   `src/core/content/types.ts`). Export `create<Name>(ctx)` that builds geometry from primitives or
   loads assets with `ctx.loader.gltf(url, kb)` / `.ktx2()` / `.texture()`. The `kb` weight feeds
   the boot bar, so use the real file size.
2. Read colours from the theme (`theme.palette.*`), never literals. Scale particle counts by
   `TIER_CONFIG[tier].particles`.
3. Glow: `markBloom(object)`. Everything not marked still occludes the bloom.
4. Interactive: `interaction.register(object, { id, label, route, onHover, onClick })`. Hits on
   child meshes resolve to the registered object. Add the same destination to the DOM mirror
   ("Scene objects" list) for keyboard and screen-reader users.
5. Per-frame work goes in an `update(dt, elapsed)` called from the runtime's frame callback. Use
   `dt` (clamped to 1/20 s, 0 after pauses), never wall-clock time.
6. Disposal: anything in the scene graph is released by `engine.dispose()`. Render targets or
   other GPU objects outside it must go through `engine.track(resource)`. The `/lab/scene`
   harness "Mount/dispose ×10" (and `scene-engine.spec.ts`) must still report `leaked=0g/0t`.
7. Compressed assets: glTF with Meshopt or Draco, textures as KTX2, in `public/models/` and
   `public/textures/`, each listed in `public/models/LICENSES.md`. Budgets: < 3 MB high, < 1 MB
   medium (Brief §15).

## Debugging

- `/lab/scene` (noindex, gated in phase 09): mount/dispose cycles with leak reports, waypoint
  buttons, a scrub slider, the event log and live `stats()` (FPS, draw calls, programs, memory).
- Measured on the full Neon Megacity at the hero waypoint (2026-12-03, phase 06 T10, ADR-019):
  dev GPU 111 / 111 / 117 fps (display-capped) at 115 / 115 / 51 draw calls (high / medium /
  low; post adds ~16 passes and the bloom pass redraws the scene), 39k / 38k / 19k triangles;
  first-frame long task 68 ms. Headless SwiftShader: 31 / 31 / 21 fps. 3D asset files: 0 KB
  (all procedural; `npm run assets` checks the §15 budget).
- Props built from many primitives go through `world/mergeStatic.ts` (one mesh per material);
  pass moving sub-parts in its `skip` list.
