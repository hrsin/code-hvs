# PHASE 06: 3D scene content: "Neon Megacity Command Deck"

> Standalone prompt. Paste it whole into a fresh Claude Code session at the repo root. Opus is recommended.

## Context
Using the engine from phase 05, build the actual world: a night cyberpunk megacity seen from a rooftop command deck, with Blade Runner/Dune amber haze, an Interstellar-style ringed singularity in the sky and gothic-industrial spires on the horizon. A white sculpted sci-fi workstation sits in the foreground, and **interactive props are drawn from the owner's resume**. Every design must be **original**: no real brands and no franchise insignia or characters.

Look at `docs/source/refs/ref-cyberpunk-city.png` (mood, palette, layering) and `ref-workstation-1.png` / `ref-workstation-2.png` (the foreground desk form language) before you start.

## Preflight (mandatory)
1. Read `CLAUDE.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md` and `docs/SCENE.md`.
2. Read `docs/PROJECT_BRIEF.md` **§4 (all), §7.3, §7.4, §7.5, §15**.
3. View the three reference images.
4. `git status`, `git log --oneline -10`; confirm `phase-05-complete`. Handle interruptions via `00-RESUME.md`.
5. Copy T1–T11 into the task board. Print the Preflight Report and a **scene layout plan**: a top-down ASCII sketch of the deck, the props, the skyline layers and each waypoint's camera position. Then wait for "go".

## Tasks (CLAUDE.md §1.2 for each; take a screenshot of the dev page after each visual task where tools allow, and describe it)

**T1: Theme system**
- `themes/types.ts` (fog color and density, sky gradient stops, horizon haze color, neon palette pulled from `tokens.ts`, light intensities, bloom strength and threshold, particle color) and `themes/neonMegacity.ts`. `setTheme()` tweens between themes.
- Add a stub `themes/desertDune.ts` (amber dusk desert, lighter fog, the singularity dominant) to prove themes can be swapped, behind the flag `sceneThemeSwitcher`.
- ✅ Calling `setTheme('desertDune')` from the console visibly changes the mood.

**T2: Sky, atmosphere, singularity**
- A gradient sky dome shader with an amber horizon band and stars. The singularity is a black sphere, an additive accretion-disk ring shader (animated) and a subtle screen-space lensing distortion (high tier only). There's exponential fog, drifting dust/rain particles (instanced points; counts set by tier) and additive light cones.
- ✅ Looks good at all tiers; low tier stays ≥ 45fps on integrated GPUs (estimate from draw calls and tris; log `renderer.info`).

**T3: Procedural skyline**
- Three or four depth layers of **instanced** buildings with an emissive-window shader (per-instance random seed, lit ratio and flicker). Far-layer gothic spires/buttressed towers come from lathe or extrude silhouettes. A neon trim edge glow sits on near buildings. Keep draw calls under about 60 total for the skyline.
- ✅ Draw calls and triangle count logged in the commit.

**T4: Signage & holographic billboards**
- `CanvasTexture` signs with **original** text (e.g., "ORION", "CAN-FD", "STM32H7", "推進", "データ", "零号"), some animated (scrolling and flicker). 3–5 holographic billboards show **featured projects** (title + one metric pulled from the content layer at build time and passed in as plain data), with scanline and glitch shaders.
- ✅ No real brand names anywhere (grep the textures' source strings).

**T5: Command deck + workstation (hero prop)**
- A rooftop deck with railings (brass/iron detailing) and floor light strips. The **white sculpted workstation** is built from Extrude/rounded geometry echoing the refs: a faceted angular frame, a main monitor plus a side monitor, a keyboard tray, a chair. The monitors get live `CanvasTexture` UIs: a scrolling CAN log (`0x1A3 [8] 3F 00 …`), BMS cell-voltage bars and a code snippet, updated at ≤ 10fps to save performance.
- Register it as interactive: id `workstation`, route `/skills`.
- ✅ It reads clearly as "white futuristic desk" against the neon city.

**T6: Resume props, part 1**
- **EV on a hover-pad** (a low-poly open-wheel Formula Student car from primitives, or a CC0 glTF with its license logged in `public/models/LICENSES.md`) → `/experience`.
- **LiDAR unit + point-cloud sweep** (an instanced-points scan line sweeping across the street, which brightens on hover) → `/projects/driverless-perception`.
- **PCB tower** (a facade shader with trace patterns and signal pulses flowing along the traces; it speeds up on hover) → `/projects/six-layer-ecu`.
- ✅ Each prop is registered with id, label and route; hover effects work.

**T7: Resume props, part 2**
- **CAN-frame data streams**: instanced packets flowing along splines between buildings. On hover they slow down and a hex-ID label appears → `/projects/lap-analysis-toolchain`.
- **Battery-cell skyscraper**: a column of cells with voltage bars that "charge" on hover → `/experience#bms`.
- **Trophy hologram** on the desk (a spinning abstract trophy, "BEST FIRMWARE · FB 2026") → `/experience#achievements`.
- **Singularity click** → `/lab` if the `labTeaser` flag is on, otherwise an "AI lab: coming online" toast.
- **Flying vehicles**: instanced, following splines with light trails. These are ambient and not interactive.
- ✅ All props from Brief §4's table are present and routed correctly.

**T8: Hover UX + accessibility mirror**
- On hover: a rim/outline glow (selective bloom layer or a fresnel shell mesh), the HUD tooltip (`HudFrame`-styled DOM, positioned from the projected point and clamped to the viewport) and the cursor's `target` state. Click and Enter both navigate.
- `SceneA11yMirror.astro`: a visually hidden list of "Scene objects" links, generated from the same prop registry data (one source of truth: `src/core/scene/props/registry.ts`), which become visible on focus.
- ✅ Tab reaches every prop link; the screen-reader text is meaningful.

**T9: Waypoint choreography**
- Tune the `hero`, `projects`, `experience`, `skills`, `contact`, `lab` and `notFound` waypoints so each one frames its props well, leaving space for the DOM text overlay (hero text on the left third and the scene focal point on the right two-thirds on desktop; on mobile the text is on top and the scene is centered lower).
- Detail pages dim the scene with a `--color-bg` overlay at about 70%, plus a slight blur on the medium and high tiers.
- ✅ A screenshot or description of each waypoint at 1440 and 390 widths.

**T10: Performance pass**
- Merge or instance where possible, share materials, keep textures at power-of-two sizes and compress any glTF/KTX2 (`scripts/optimize-assets.ts` using gltf-transform, and record it in an ADR). Check the budgets in §15. Freeze static matrices (`matrixAutoUpdate=false`).
- Make the `off`-tier fallback poster a real render: capture a frame from the hero waypoint and save it as `public/scene-fallback.avif`. Write a dev-only capture script and document it.
- ✅ A table of fps and draw calls per tier (high/medium/low) in the commit body; assets are within budget.

**T11: Scene QA**
- Test mouse look at the edges, rapid route changes during a `flyTo`, tab hide/show, window resize, context loss (`WEBGL_lose_context`), reduced motion and the `?quality=` overrides. Fix whatever you find.
- Update `docs/SCENE.md` with how to add a new interactive prop in 5 steps, and how to add a new theme.
- ✅ No console errors; no memory growth after 20 navigations (log `renderer.info.memory` before and after).

## Exit checklist
- [ ] T1–T11 DONE; verify and e2e pass
- [ ] Every §4 prop present, interactive and routed; the a11y mirror is complete
- [ ] Original designs only (no brands or IP); any third-party models are CC0 and logged
- [ ] Perf budgets met per tier; the fallback poster is a real render
- [ ] The theme swap works
- [ ] Tag `phase-06-complete`; "Next: prompts/07-landing-page.md"
