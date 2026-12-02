# PHASE 05: 3D engine foundation (framework-agnostic Three.js)

> Standalone prompt. Paste it whole into a fresh Claude Code session at the repo root. Opus is recommended.

## Context
Build the reusable 3D engine: renderer, loop, mouse-driven camera rig ("the camera is the user's mouse"), waypoints, quality tiers, asset loading with progress and raycast interaction. **Scene content comes in phase 06.** Here, use a simple test scene (a grid floor plus a few emissive boxes plus fog) to prove the engine. Everything lives in `src/core/scene/` with **zero framework imports**.

## Preflight (mandatory)
1. Read `CLAUDE.md`, `docs/PROGRESS.md` and `docs/DECISIONS.md`.
2. Read `docs/PROJECT_BRIEF.md` **§7.1, §7.2, §7.4, §7.5, §8.1 (loader progress), §15 (budgets), §16**.
3. `git status`, `git log --oneline -10`; confirm `phase-04-complete`. Handle interruptions via `00-RESUME.md`.
4. Copy T1–T9 into the task board, print the Preflight Report and plan (include a short module diagram), then wait for "go".

## Tasks (CLAUDE.md §1.2 for each)

**T1: Public API & types (`api.ts`, `types.ts`)**
- Define `createScene(canvas, options): SceneHandle` with the methods and events from §7.1, plus a typed event emitter (`src/core/utils/emitter.ts`). Write the API doc comment first. This is the contract every later phase and any future port depends on.
- ✅ The types compile; there's an emitter unit test.

**T2: Engine (`engine.ts`)**
- WebGL2 renderer (antialias per tier, sRGB output, ACES tone mapping), a single rAF loop using `renderer.setAnimationLoop`, a fixed-timestep-friendly `delta`, resize via ResizeObserver with a DPR cap per tier, pausing on `visibilitychange`, and `dispose()` that traverses and disposes geometries, materials, textures and render targets and removes every listener.
- ✅ A unit test (with a mocked renderer) shows dispose releases everything; manually, mounting and disposing 10 times in the dev console doesn't grow `renderer.info.memory`.

**T3: Camera rig (`cameraRig.ts`)**
- Pointer → yaw ±12° and pitch ±6° with frame-rate-independent damping (`1 - Math.exp(-k*dt)`) and ±0.3 positional parallax. Touch: drag-to-look plus a gentle idle drift. The gyroscope is optional, only after a user gesture and permission, and behind the flag `gyro`.
- `flyTo(waypoint, {duration, ease})` uses GSAP on position and target. `scrubPath(progress)` follows a CatmullRom spline through ordered waypoints (for scroll in phase 07).
- Reduced motion: no drift or parallax, and `flyTo` becomes an instant cut that the UI cross-fades.
- ✅ Unit tests for the mapping, damping and clamps (pure functions extracted).

**T4: Waypoints (`waypoints.ts`)**
- Named waypoints `hero`, `projects`, `experience`, `skills`, `contact`, `lab` and `notFound` (position, target, fov) as data. A route → waypoint map lives in `src/core/scene/routes.ts`.
- ✅ Every route in Brief §3 maps to a waypoint (unit test).

**T5: Quality tiers (`quality.ts`)**
- Initial tier detection (cores, deviceMemory, the WebGL renderer string for known weak GPUs, `saveData`, reduced motion) and a 2-second FPS probe that auto-downgrades one tier if the average is < 45. Tiers configure DPR, post-processing on or off, particle counts and shadow use. The `off` tier means the canvas is never created and a fallback image is shown.
- An override via `?quality=high|medium|low|off` and a localStorage key (try/catch).
- ✅ Unit tests for detection and downgrade logic.

**T6: Asset loader (`loader.ts`)**
- Wraps `THREE.LoadingManager`, GLTFLoader (+ MeshoptDecoder / DRACOLoader, with decoders self-hosted in `public/`) and KTX2Loader. It emits `progress` (0–1) and `ready`. Use a weighted progress that includes shader compile (`renderer.compileAsync`).
- Implement the phase-04 loader's progress-source interface with it, so the boot sequence shows real progress.
- ✅ The boot-sequence percentage tracks real loading (throttle the network in devtools to verify, and describe it in the commit).

**T7: Interaction (`interaction.ts`)**
- A register API: `registerInteractive(mesh, { id, label, route, onHover?, onClick? })`. Raycast only on registered meshes, at most once per frame, and only when the pointer moved. Emit `objectHover` (with a screen-space position for DOM tooltips) and `objectClick`. Keyboard is handled by the DOM mirror (phase 06).
- Set the cursor state to `target` via a callback (no direct DOM coupling. The UI adapter wires it to the cursor module).
- ✅ The test scene's boxes are hoverable and clickable; events are logged.

**T8: Post-processing (`postfx.ts`)**
- Choose EffectComposer (three/examples) or the `postprocessing` library and record an ADR. Selective bloom (emissive layer), vignette, film grain and subtle chromatic aberration (high tier only). Everything is toggled by tier.
- ✅ FPS stays at or above target on the test scene (log `renderer.info` and FPS).

**T9: UI adapter & mount**
- `src/ui/layout/SceneCanvas.astro`: a persistent `<canvas>` plus the fallback `<img src="/scene-fallback.avif" alt="">` (generate a placeholder image now; replace it in phase 06). **Dynamic import** of `@core/scene/api` after first paint (`requestIdleCallback` or after the loader starts), so three.js never blocks LCP.
- On every `astro:page-load`, call `setWaypoint(routeToWaypoint(pathname))`. On `objectClick`, navigate with Astro's `navigate()`. On `objectHover`, update a HUD tooltip and the cursor.
- If WebGL is unsupported or there's a context-loss error, fall back to the image and a "3D off" note. Handle `webglcontextlost` and `webglcontextrestored`.
- ✅ Navigating between pages flies the camera with no canvas re-creation (assert the canvas element's identity in e2e); the initial JS bundle excludes three (check the build stats and record the sizes).

## Exit checklist
- [ ] T1–T9 DONE; verify and e2e pass
- [ ] `src/core/scene` has zero framework imports (lint)
- [ ] three.js is lazy-loaded; the initial JS size is recorded and within the §15 budget
- [ ] Mount/dispose doesn't leak; there's a context-loss fallback
- [ ] Reduced motion: a static camera
- [ ] `docs/SCENE.md` written: the API, events, waypoints, tiers and how to add a prop
- [ ] Tag `phase-05-complete`; "Next: prompts/06-3d-scene-content.md"
