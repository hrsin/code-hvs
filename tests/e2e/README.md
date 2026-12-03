# `tests/e2e/`

Playwright specs against the built site. Kept out of `npm run verify` because they are slow.

## The 3D scene in e2e

- `fixtures.ts` runs every spec with the scene **off** (`localStorage['hvs:quality'] = 'off'`), so shell specs test the shell and six parallel workers don't compete for software WebGL (headless Chromium uses SwiftShader). `loader.spec.ts` sets the same in a `beforeEach`.
- Scene specs opt in with `test.use({ sceneQuality: 'auto' })`: `scene-engine.spec.ts` (the `/lab/scene` harness: leaks, flights, progress, hover/click, post per tier) and `scene-canvas.spec.ts` (the persisted canvas, the initial-bundle budget, fallbacks, context loss, click-to-navigate, the boot bar waiting on scene assets).
- `landing-contrast.spec.ts` measures text contrast over the scene (live and poster) per landing section; method in docs/MOTION.md "Text contrast over the scene". `CONTRAST_REPORT=1` prints margins.
- `/lab/scene?quality=high|medium|low` forces a tier (the choice is remembered; `?quality=auto` clears it). Headless SwiftShader auto-detects `low`.
