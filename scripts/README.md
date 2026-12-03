# `scripts/`

Node build-time scripts (token generation, contrast checks, asset optimisation) run via npm scripts. They may import `src/design/tokens` and `src/core` pure helpers, but are never imported by the site itself.

| Script                | npm                        | What                                                                                                                                                             |
| --------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `optimize-assets.ts`  | `npm run assets`           | 3D asset gate: §15 budget, power-of-two textures, meshopt/Draco glTF (prints the gltf-transform command to compress). Also run by the unit tests.                |
| `capture-fallback.ts` | `npm run capture:fallback` | Dev only. With `npm run dev` running, renders the hero waypoint in headless Chromium and writes `public/scene-fallback.avif`. Re-run when the hero look changes. |
