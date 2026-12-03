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
     │                   visibility / manual / context-loss / compiling pauses, dispose() with a leak report
     ├─ quality.ts       tiers, detection, ?quality= override, FPS probe   (deviceSignals.ts reads the browser)
     ├─ cameraRig.ts     base pose (real-time-clocked GSAP flyTo, CatmullRom scrubPath) + damped look
     │   ├─ cameraInput.ts  mouse, touch drag + idle drift, gyro (flag)
     │   └─ cameraMath.ts   pure maths (unit-tested)
     ├─ waypoints.ts     named poses with a focus (data) ── routes.ts  route → waypoint, detail routes
     ├─ framing.ts       text-safe framing: focus right of centre (wide) / low centre (portrait)
     ├─ loader.ts        glTF + Meshopt + Draco, KTX2, textures; byte progress; per-part compile + texture upload
     ├─ interaction.ts   registered raycast targets → objectHover / objectClick, Enter activates
     ├─ hoverGlow.ts     fresnel rim shells on the hovered object
     ├─ postfx.ts        EffectComposer: selective bloom, vignette, grain, CA, lensing; prepare() warms shaders
     ├─ themes/          SceneTheme, neonMegacity (default) + desertDune, lerpTheme blend
     ├─ world/           the Neon Megacity: sky, singularity, skyline, spires, street, deck, signage,
     │                   billboards, light cones, particles; layout.ts anchors; mergeStatic.ts
     ├─ props/           workstation, trophy, EV, LiDAR, PCB tower, battery tower, CAN streams, flyers;
     │                   registry.ts = labels/routes shared with the DOM mirror
     └─ inertHandle.ts   the same SceneHandle that renders nothing (off / unsupported / disposed)
```

## API

```ts
const scene = createScene(canvas, {
  theme,            // SceneTheme | ThemeId (default: neonMegacity)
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
scene.highlight('pcb-tower');   // or ['billboard-verse-job-tracker', 'can-stream']; null clears (ADR-021)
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

## Highlighting props from the DOM (phase 07)

- `highlight(ids)` lights scene objects by id with the same per-prop hover effects and fresnel rim as a pointer hover, but no tooltip and no cursor change. It replaces the previous highlight; unknown ids are ignored; `null`/`[]` clears. Pointer hover and highlight share one hover state per object, so neither switches off the other's effect.
- Ids: `sceneObjectId(prop, slug)` in `props/registry.ts`: the `sceneProp`, or `billboard-<slug>` for billboards (one per featured project).
- Rim shells for several objects share the `MAX_SHELLS` budget (48).
- DOM side: the `sceneHighlight` behavior (cards, chips) dispatches `hvs:scene-highlight` `{ ids, source }` on hover/focus; `src/ui/lib/scene.ts` forwards it, and clears on `astro:before-preparation`. The element whose highlight is on gets `data-highlighted`; elements matching its `related` selector get `data-related` (skill chips mark the featured cards of their projects). With `toggle`, a click/tap/Enter pins it (`aria-pressed` on a button) until clicked again or another element takes over. One highlight is live page-wide.

## Landing scroll ↔ camera (phase 07)

- `src/core/motion/scrollScene.ts` (framework-free) maps scroll to a path progress: each `[data-scene-section="<waypoint>"]` on `/` has a *hold zone* (while a taller-than-viewport section fills the screen, or the point where a shorter one is centred) and progress is linear between zones. A damped follower (rate 12/s) smooths keyboard and native jumps; `scrubPath(progress)` places the camera. Pure helpers `buildAnchors`, `pathProgress`, `nearestIndex` are unit-tested.
- `scrollDriver.ts` feeds it from one GSAP ScrollTrigger spanning the page (Lenis and native scroll both update it) and re-measures on ScrollTrigger's global `refresh` (so later pins are included).
- `src/ui/lib/landingScroll.ts` + `scene.ts`: started on `astro:page-load` for `/`, destroyed on `astro:before-preparation` (before the camera flies to the next route), so no trigger outlives the page.
- Reduced motion: no scrub; an IntersectionObserver on the viewport centre line picks the section and the adapter cuts (`fadeCut` + instant `setWaypoint`). Scene off: same observer, nothing to move.
- `<html data-waypoint>` always names the current waypoint (route waypoint, or the landing section's). It is a debug/test hook, set even when the scene is off.
- A restored scroll position (reload, back/forward) starts on that section's waypoint instead of `hero`.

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

## How to add an interactive prop (5 steps)

1. **Register it.** Add the id to `SCENE_PROPS` in `src/core/content/types.ts` and an entry to
   `sceneObjects()` in `props/registry.ts`: `label` (tooltip and mirror link text), `description`
   (screen-reader text) and `route`. The DOM "Scene objects" mirror is generated from this list,
   so keyboard users get the prop automatically. Reserve its footprint and anchor in
   `world/layout.ts` (`RESERVED`, `ANCHORS`) so the skyline leaves room.
2. **Build it.** Create `props/<id>.ts` exporting `create<Name>(ctx: WorldContext): WorldPart`.
   Use primitives or `ctx.loader.gltf(url, kb)` / `.ktx2()` / `.texture()` (`kb` = real file size,
   it drives the boot bar). Colours come from `ctx.theme.palette.*`, never literals; scale counts
   by `ctx.tier`. Glowing parts: `markBloom(mesh)`. Many static primitives: call
   `mergeStatic(group, [partsThatMove])` (one draw per material), then freeze the group
   (`updateMatrix(); matrixAutoUpdate = false`).
3. **Make it interactive.** `ctx.interaction.register(group, { ...sceneObject('<id>', ctx.data,
   ctx.flags), onHover })`. Child-mesh hits resolve to `group`; the rim glow, HUD tooltip,
   Enter-to-activate and routing come for free. An invisible hit proxy
   (`MeshBasicMaterial({ visible: false })`) helps small props.
4. **Animate and theme it.** Return `{ update(dt, t), applyTheme(theme), setTier(tier), dispose }`
   (all optional). Use `dt` (clamped, 0 after pauses), not wall-clock time; under
   `ctx.reducedMotion` jump to the end state. Hover effects ease in `update`.
5. **Wire and check it.** Add `create<Name>(ctx)` to the parts list in `world/index.ts`, add a
   case to `tests/unit/core/scene/props.test.ts` (registers, updates, disposes), and run
   `npm run verify`, `npm run assets` (asset files: power-of-two, meshopt/Draco, listed in
   `public/models/LICENSES.md`, < 3 MB high / < 1 MB medium) and the scene e2e specs. If the
   prop changes the hero, re-run `npm run capture:fallback`.

## How to add a theme

1. Copy `themes/desertDune.ts` to `themes/<name>.ts` and fill in every field of `SceneTheme`
   (`themes/types.ts`). Every colour is a full `#rrggbb` (a unit test enforces it, so the blend
   can interpolate). Keep body-text contrast in mind: the page text sits on top of the scene.
2. Add the id to `THEME_IDS` in `themes/types.ts` and the object to `THEMES` in `themes/index.ts`.
3. Try it in dev: `__hvsScene.setTheme('<name>')` (blends over 1.2 s; instant under reduced
   motion). In production a non-default theme also needs the `sceneThemeSwitcher` flag.
4. Props pick up the change through `applyTheme`; a prop that hard-codes a colour is a bug.

## QA checklist (phase 06 T11)

`tests/e2e/scene-qa.spec.ts` fails on any console error while it: sweeps the mouse to every
edge and off the window; changes route five times inside one flight; fakes tab hide/show;
resizes 1440 → 390 → 1280 (the drawing buffer follows); boots under reduced motion; honours
`?quality=low|medium|high` (`data-scene-tier`). Context loss/restore, `?quality=off` and no
WebGL2 are in `scene-canvas.spec.ts`; mount/dispose leaks in `scene-engine.spec.ts`.
Memory over navigations needs the dev handle: with `npm run dev`, visit every route once, then
20 more navigations: `__hvsScene.stats()` must report the same geometries / textures / programs
(2026-12-03: 58 / 24 / 78 before and after, also after a hover).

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
