# 3D asset licenses

Every 3D asset (`public/models/`, `public/textures/`, the scene fallback still) with its source and license.

| File | Source | License |
|---|---|---|
| `../scene-fallback.avif` | Still of the procedural Neon Megacity scene at the hero waypoint, rendered by the engine with `scripts/capture-fallback.ts` | Owner's own work |

Every scene prop is procedural (built in code), so there are no model or texture files today. Add a row for any file placed in `public/models/` or `public/textures/`; `npm run assets` checks budget, power-of-two sizes and glTF compression.
