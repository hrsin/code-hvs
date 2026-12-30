# SCENE: the 3D city (`src/core/city/`)

> **On the branch `feat/halcyon-city`** the city is Halcyon (ADR-097), and what this page says of the engine's inside, its models and its looks is about the one before it. Halcyon's own notes are in its repository (`docs/DECISIONS.md` there). The map of the page round it still holds. New in what it tells the page each frame (ADR-099): `spot`, the place in page pixels of what the section's plate goes by (Projects: the front panel's sides, from its foot to the floor before the turntable; Contact: the pane of the window at the page's left; else null), and `shift`, how far the camera leans after the pointer, from -1 to 1. `core/city/place.ts` turns a spot into a plate's place.

The public site is one scroll through a city at dusk (a first visit), by night or by day, ported from the owner's neon-deck
project (ADR-056). The engine is vanilla three.js with no framework imports (ESLint-enforced);
React (`src/ui/city/`) draws the text, menus and pages over it.

## Map

```
src/ui/layout/CityLayout.astro   the document: SEO, the mist (first paint), plain HTML copy, content as JSON
src/ui/city/main.tsx             mountCity(): picks the quality tier, starts <App>
src/ui/city/App.tsx              the panels, rail, menu, pages; html[data-city] = loading | ready | flat
src/ui/city/ui/Stage.tsx         owns the canvas; import()s the engine, so it is its own chunk
        ▼
src/core/city/engine/Engine.ts   createEngine(canvas, { tier, auto }, callbacks, signal) → EngineHandle
  ├─ timeline.ts   the sections and flights as positions on the scroll (SECTION_IDS, TOTAL)
  ├─ rig.ts        camera path, pointer look, the stop in each section
  ├─ daylight.ts   night ↔ day, 0…1
  ├─ picker.ts     what can be pointed at and clicked in the scene
  ├─ post.ts       bloom, grade, grain, lens fringe
  ├─ quality.ts    what each tier draws (TIERS)
  └─ world/        sky, buildings, street, traffic, rain, deck, screens, metro, car …
src/core/city/quality.ts         which tier a device gets; ?quality= override
src/core/city/governor.ts        resolution, then tier, follow the frame rate all visit long
src/core/city/showcase/          the project cards that orbit the car's stage
src/core/city/about/             the map, the skills helix and the activity grid of the About page
src/core/city/action/            the liquid and electric buttons
src/core/city/routes.ts          address → page (parseRoute)
src/core/city/content.ts         the content the city reads (see below)
```

## API

```ts
const city = await createEngine(canvas, { tier: 'high', auto: true }, {
  progress(p, label) {}, ready() {} /* the opening view; the rest follows, ADR-090 */, frame(f) {}, hover(h) {},
  error(e) {},          // also a lost WebGL context: show the page without 3D
  timed(t) {}, paced(fps) {}, // once each: the loading stages, then a steady frame rate (ADR-120)
}, abortSignal);
city.scrollToSection('projects'); city.jumpTo(T);
city.setDay(1);          // ease to day; setDay(1, true) cuts
city.setCovered(true);   // a page is over it: hold the last frame
city.stats(); city.dispose();
```

## Content

Nothing personal is written in the code. `src/core/content/cityContent.ts` (`toCityContent`) turns
`src/content/**` into what the city needs; `CityLayout` prints it as JSON in the page
(`#city-content`) and `readContent.ts` reads it there. Headings and other copy are in
`city` in `src/content/content.yaml`; each project's card is the `card:` block of its entry there.

## Quality tiers

| Tier | Pixel ratio | Bloom and finish | Contact shadows | Rain | Flyers / cars / people |
|---|---|---|---|---|---|
| high | 1 to 1.75 | yes | half resolution | 16000 | 16 / 70 / 140 |
| medium | 0.85 to 1.25 | yes | no | 9000 | 12 / 44 / 90 |
| low | 0.8 to 1.25 | no | no | 4500 | 8 / 24 / 40 (and no photos or models: 5.4 MB less) |
| phone | 1.25 to 2 | no | no | 4500 | 8 / 24 / 40 (no photos or models) |
| off | no canvas, no engine download: the sections over a still picture | | | | |

Detection: no WebGL2, or WebGL drawn in software (no graphics card) → off; data saver or a weak GPU → low; ≤ 2 cores or ≤ 2 GB → low;
touch-only → phone; ≤ 4 cores, ≤ 4 GB, reduced motion or an entry-level card (`MID_GPU`, such as an RTX 3050) → medium;
else high. While frames are slow, at any time in the visit, `governor.ts` lowers the resolution, then the tier (never to
off). Every tier but high shows the page at once over a still, and the city fades in (ADR-085, ADR-087).
`?quality=high|medium|low|phone|off` overrides it, holds it there (only the phone's resolution still moves) and is
remembered (`localStorage['hvs:quality']`); `?quality=auto` forgets it.

**On phones the city itself is smaller** (`route` and the fields after it in `halcyon/engine/quality.ts`, ADR-109): near detail
only along the camera's route, one band of silhouettes, one stone to a design, fewer neon signs and models of vehicle, one
shadow cascade. What is new in the scene should ask whether a phone needs it: each material costs a slow phone about 30 ms
of loading, and each mesh is drawn two or three times a frame.

## Without 3D

`html[data-city="flat"]` (no WebGL2, no graphics card, a lost context, an engine error, or `?quality=off`): the same
sections stand one under another over `public/stills/city-{night,day}.webp` (`src/ui/city/flat.css`).
Without JavaScript, or if the app never starts, `PlainPage.astro` is the page. Re-render the stills
with `npm run capture:stills` when the first view changes.

## Changing things

- **Where the camera goes:** `timeline.ts` (order and length of sections), `rig.ts` (path).
- **What is built:** `world/*`. Each builder gets the shared context (`shared.ts`) and registers its
  geometries and materials for `dispose()`.
- **Colours:** `layout.ts`, `world/*` and `showcase/palette.ts`. The 3D keeps its own colours (ADR-057).
- **Look at it** at 1440 and 390 px wide, at dusk, by night and by day, then run `npm run verify` and
  `npx playwright test city`.
