# DECISIONS: Architecture decision log

> Append-only. One entry per decision or dependency. Newest at the bottom.
> Format:
> ### ADR-NNN: Title (YYYY-MM-DD, phase-NN)
> **Decision:** … **Why:** … **Alternatives considered:** … **Consequences / porting notes:** …

### ADR-001: Initial stack (pre-seeded by the brief, phase-00)
**Decision:** Astro (latest stable) + TypeScript strict, vanilla Three.js for 3D, GSAP (+ScrollTrigger) for animation, Lenis for smooth scroll, Astro View Transitions (`<ClientRouter />`) for page transitions, Vercel adapter for the few server routes (contact API, lab gate).
**Why:**
- Astro ships zero JS by default, has content collections (Markdown/JSON plus zod schemas) that stay portable, and supports islands for any framework.
- View Transitions with `transition:persist` keep one WebGL canvas alive across pages, so there is no scene reload on navigation.
- Vanilla Three.js (not React Three Fiber) keeps the 3D engine framework-agnostic, so it ports unchanged to React, Vue, Svelte or plain HTML.
- GSAP is free for all uses, including the formerly paid plugins. It is the industry standard for timeline and scroll animation.
**Alternatives considered:** Next.js + R3F (couples the 3D to React; page transitions with a persistent canvas are awkward in the App Router). Vite SPA (weaker SEO and no content collections).
**Consequences:** All logic lives in `src/core` (framework-free). A port only rewrites `src/ui` and `src/pages`.
