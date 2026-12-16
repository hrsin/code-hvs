# Neon-deck UI for code-hvs.com: design

Status: proposed in chat on 2026-12-15; the owner replied "Whole public site", and the work went ahead on that.
Source: `D:\ui-components\neon-deck` (read-only: copied from, never edited).
Replaces the new-repo plan in `prompts/new-site/BUILD.md`.

## Intent
Visitors to code-hvs.com should see neon-deck (the scroll-through city, its menu, day/night switch, project cards,
About and Projects pages) while the site keeps its content, addresses, contact sender, private lab and SEO.

## Goals
- `/` is the neon-deck city, with its look, camera flight, city seed and post-processing unchanged at the high level.
- Real addresses: `/about`, `/projects`, `/projects/<slug>`, `/contact`; `/experience` and `/skills` open those parts
  of About. Old anchors (`/experience#bms`, `#achievements`, …) still land.
- Every address has server-rendered text, its own title, description, canonical, OG image and JSON-LD.
- Facts come from `src/content/**` only; neon-deck's own wording moves there too.
- Both contact forms post to the existing `/api/contact`, with its validation, bot checks and mailto fallback.
- Quality levels (high, medium, low, off) with `?quality=`, and a still image with readable panels when 3D cannot run.
- The lab keeps working; only its colours and fonts change.

## Non-goals
New 3D content, WebGPU, a monorepo, a CMS, analytics, deploying or merging.

## Anti-goals
- Broken old links, or content only reachable with JavaScript and WebGL.
- A redrawn scene that merely resembles neon-deck.
- Publishing where the owner lives: the site says "Mumbai, India". Anything narrower stays out of text and map.

## Approaches
1. **neon-deck's React app takes over each public page, with Astro rendering the text, head and routes** (chosen).
   Keeps neon-deck exact and the SEO intact. Costs a React dependency.
2. Rewrite its panels and pages as Astro components: no React, but a rewrite of about 5,000 lines that would drift.
3. Serve neon-deck's own build beside the site: least work, but no real addresses and the content is duplicated.

## Rule exceptions (CLAUDE.md), proposed with the design
- React is added, in `src/ui/city/` only. `src/core/**` stays framework-free.
- Copied neon-deck files may exceed 250 lines and keep their built-in colours and timings.

## Left to the builder
File layout, test structure, which old files become unused, fallback styling.
