# `src/core/scene/`

Vanilla Three.js engine behind one function: `createScene(canvas, options)` in `api.ts` returns a
`SceneHandle` (`setWaypoint`, `scrubPath`, `setTheme`, `setQuality`, `on(...)`, `pause`, `resume`,
`stats`, `dispose`). Imports only `three`, `gsap` and `src/core/**` (ESLint-enforced). Everything
created here must be disposed. Full guide, events, tiers and "how to add a prop": `docs/SCENE.md`.
