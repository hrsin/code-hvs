# `tests/e2e/`

Playwright specs against the built site. Kept out of `npm run verify` because they are slow.

- `fixtures.ts` runs every spec with the 3D **off** (`localStorage['hvs:quality'] = 'off'`), so parallel workers don't compete for software WebGL, and `page.goto` resolves once the page can be used. `city-scene.spec.ts` and one security test turn it on (`test.use({ sceneQuality: 'auto' })`).
- What lies behind an open page stays mounted but `inert`. Playwright's role locators still find it, so use `heading(page)` from the fixtures, or scope to `.about`.
- `contrast.spec.ts` measures text against the painted pixels, night and day (method: docs/MOTION.md).
- `E2E_PROJECTS=chromium npx playwright test` runs one browser.
