# `src/core/`

Framework-agnostic TypeScript: the 3D city (`city/`), behaviors, motion presets, content types and selectors, contact, AI client, lab auth, flags and utils. It must not import `astro`, `react`, `vue`, `svelte` or `@ui/*` (enforced by ESLint). It may import `@design/generated` and third-party libs (three, gsap, lenis, zod).
