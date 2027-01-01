# SCENE: the 3D city (`src/core/city/`)

The public site is one scroll through a city at dusk (a first visit), by night or by day: Halcyon (ADR-097), a
retro-futurist city of glass and metal. The engine is vanilla three.js (WebGPU, or WebGL 2 where there is none) with no
framework imports (ESLint-enforced). React (`src/ui/city/`) draws the text, menus and pages over it.

## Map

```
src/ui/layout/CityLayout.astro   the document: SEO, the mist (first paint), plain HTML copy, content as JSON
src/ui/layout/Gates.astro        the gates a first visit begins with, in the server's HTML (ADR-138)
src/ui/city/main.tsx             picks the quality tier, starts <App>
src/ui/city/App.tsx              the panels, rail, menu, pages; html[data-city] = loading | ready | flat
src/ui/city/ui/Opening.tsx       runs the gates and hands the name over to the headline
src/ui/city/ui/Ways.tsx          the bar: Projects, Experience, Résumé, Contact from anywhere (ADR-146)
src/ui/city/ui/Stage.tsx         owns the canvas; import()s the film or the city, each its own chunk
src/ui/city/ui/play/             the panels of free flight and photo mode, and the warning before it (AskPanel)
        ▼
src/core/city/engine/            four names the page imports, passed on from halcyon/
src/core/city/opening/           the gates: fan (drawing), tempo (times), gates (the run), way (of the words)
src/core/city/film/              the city as a film, which everybody sees first: see "The film"
src/core/city/quality.ts         which tier a device gets; ?quality= override
src/core/city/{arrival,flight,lens,sensors,theme,place}.ts   small rules the page and the city share
src/core/city/halcyon/
  ├─ scene.ts          createEngine: loads, builds, warms up, runs the frames
  ├─ world-create.ts, world.ts   what the city consists of, and one frame of it
  ├─ play.ts, helm.ts, beyond.ts   leaving the route: flying, its keys, what is loaded only then (ADR-132)
  ├─ hands.ts, sections.ts         pointing and clicking; the words the city is given
  ├─ port/             live.ts is the interface the page mounts; timeline.ts the scroll without three.js
  ├─ camera/           holds (the scroll's timetable), timeline, path, rig, scroll, swipe, lead (the car ahead);
  │                    flight, spring, views, aim (flying); loose (photo mode)
  ├─ city/             the ground plan (corridors, clearance, plan), designs, skins, surfaces, streets,
  │                    river*, metro*, backdrop*, skyline (and its worker)
  ├─ city/marks/       the landmarks: ledger and billboard* (roles), deck and panels (projects), tree and skill*
  │                    (skills), room (contact), skyline, obsidian, cathedral; hall* and portal (grand station)
  ├─ engine/           shaders and frames: sky, air, light, solid, glass, mirror, water*, ripples, post, moods,
  │                    quality (TIERS), governor, compile, bundles, textures
  └─ life/             people, signs, rain, drones, gates and edge of the flying area; fleet/ (vehicles),
                       aloft/ (trains, airships, birds), herald/ (the hologram), street/ (boards, posters)
public/halcyon/        paths/*.json (camera), tex/ (surface scans, screens), models/herald.bin
public/stills/         pictures of the stops, for where there is no 3D or not yet
```

## API

```ts
const city = await createEngine(canvas, { tier: 'high', auto: true, content, mood: 'dusk' }, {
  progress(share, stage) {}, // stage: a key of city.copy.flying.stages in content.yaml
  ready() {}, frame(f) {}, hover(h) {}, sectionChange(id, i) {}, play(i) {}, openProject(slug) {},
  error(e) {},                // also a lost graphics card: show the page without 3D
  timed(t) {}, paced(fps) {}, // once each (ADR-120)
}, abortSignal);
city.scrollToSection('projects'); city.step(1); city.jumpTo(T);
city.setMood('night'); city.setMood('day', true /* cut */);
city.setCovered(true);        // a page is over it: hold the last frame
city.setBack(60);             // metres behind its place; 0 gives it back (the page no longer uses it)
city.fly(); city.photo(); city.leave();
city.pilot.view(); city.pilot.flip(true);
city.stats(); city.dispose();
```

`frame` also tells `role` (which role is in front), `spot` (the place on the page of what the section's plate goes by;
`core/city/place.ts` turns it into the plate's place) and `shift` (how far the camera leans after the pointer, -1 to 1).
The film has the same interface (`film: true`). All callbacks and options are in `halcyon/port/live.ts`.

## The scroll

`camera/holds.ts` has the numbers. The page is 17.8 screens long (`TOTAL`).

| Stop | From | To | Rests at | Flight to the next (live city) |
|---|---|---|---|---|
| Arrival | 0 | 1 | 0 | 6 s |
| Experience: three roles, newest first | 2.8 | 6.1 | 3.0, 4.4, 5.8 | 5.26 s; 1.7 s from role to role |
| Projects | 8.3 | 9.8 | 8.9 | 11.4 s |
| Skills | 12.2 | 13.5 | 12.72 | 11.8 s |
| Contact | 16.1 | 17.8 | 16.78 | |

- **One step** is three notches of the wheel, two swipes on a touchpad, one swipe of a finger or one arrow key
  (`camera/scroll.ts`, `swipe.ts`). It leads to the next stop, or at Experience to the next role.
- **From Projects back** the page cuts to the oldest role. The menu, number keys and links go to the newest.
- **`PACE`** says how many times faster than its path was drawn a flight is flown in the live city: 1, 1.75, 1, 2. The
  film has shorter flights of its own (below).
- **With less motion** there are no flights and the roles change by a cut.

## The film

Everybody sees the city as a film first (ADR-146). The live city is built only to fly, with `?film=off`, or where the
build has no films. `film/clips.ts` is the table that page, recorder and build go by.

| Clip | What | Lasts |
|---|---|---|
| `stand-0` to `stand-6` | a loop for each place where the page rests: arrival, three roles, Projects, Skills, Contact | 12 s |
| `way-0` to `way-5` | from each to the next: departure, a melt, landing; between roles the whole turn | 2.6, 1.7, 1.7, 2.4, 2.5, 3 s |
| `back-1`, `back-2` | from a role back to the newer one | 1.7 s |

Every other jump melts straight to the goal's loop. The files of `film/`:

- `engine` has the interface of the live city; `joined` adds the live city for flying (`beneath` builds it, `speed` times
  it, `doubt` decides on a warning, `ahead` and its worker prepare it in the background; ADR-147).
- `reel` shows the clips, each a `take`; `larder` fetches the next ones; `timing` has the melts and how a way keeps to
  the scroll.
- `device` asks the browser what it plays, `size` decides, `choice` holds the light size and the right one, `watch` sees
  whether the device keeps up. `choose` says who gets a film at all.

| Size | Shapes | Codec | Megabits a second |
|---|---|---|---|
| 720 | tall, wide | H.264 | 3 |
| 1080 | tall, wide | H.264, HEVC | 5.5, 3.5 |
| 1440 | tall, wide | HEVC | 6.5 |
| 2160 | wide | HEVC | 12 |

Tall is for windows narrower than 0.8 of their height. Data saving, less motion, 2G, or a device that cannot play the
lightest size: still pictures. A change to the city, or to the words in it, reaches visitors only with new films:
DEPLOY.md, section 10.

## Quality tiers

`halcyon/engine/quality.ts`. Pixels are the most that are shown; the scale is the share drawn for each side.

| Tier | Megapixels, scale | Indirect light | Shadow maps | Scans | Detail within | Traffic, people / rain |
|---|---|---|---|---|---|---|
| high | 3.7, 0.67 | SSGI | 3 of 2048, 540 m | 512, then 1024 | 320 m | 1 / 1 |
| medium | 2.4, 0.62 | contact shadows (GTAO) | 3 of 1536, 420 m | 512, then 1024 | 320 m | 0.75 / 0.7 |
| low | 1.6, 0.58 | none | 2 of 1024, 260 m | 512 | 320 m | 0.5 / 0.5 |
| phone | 1.1, 0.67 | none | 1 of 1024, 120 m | 256 | 170 m, along the route | 0.35 / 0.35 |
| off | no live city: the film where there is one, or the sections over a still picture | | | | | |

Detection (`core/city/quality.ts`): no WebGL 2, or drawn in software → off; touch only → phone; data saver, a weak
graphics chip, ≤ 2 cores or ≤ 2 GB → low; ≤ 4 cores, ≤ 4 GB, reduced motion or an entry-level card (`MID_GPU`) → medium;
else high. The tier is that of the live city; the film goes by the window and the line. While frames are slow
`halcyon/engine/governor.ts` lowers the resolution, then the tier (never to off).
`?quality=high|medium|low|phone|off` overrides it and is remembered (`localStorage['hvs:quality']`);
`?quality=auto` forgets it.

**On phones the city itself is smaller** (ADR-109): detail only along the camera's route, one skin to a design, 16 neon
signs, four models of vehicle, walls and water that mirror only the sky, no furniture on the quays, lit doors in place of
the grand station. What is new in the scene should ask whether a phone needs it: each material costs a slow phone about
30 ms of loading, and each mesh is drawn two or three times a frame.

## What stands in it

- **Ground plan:** x runs east, z south; the avenue is x = 0, and the camera flies north along it. `city/corridors.ts`
  says where river and metro run; every builder asks it, so nothing stands in their way. `city/clearance.ts` keeps the
  camera's route and views free.
- **Experience** (ADR-139): a black glass tower at (97, 600) (`marks/ledger.ts`) with the thread of roles
  (`marks/billboard*.ts`). `billboard-plan.ts` has its measures, `billboard-time.ts` the months and years.
- **River** (ADR-142): a ring round the Herald's tower (0, -1500), 84 to 122 m from its middle, and a canal 34 m wide
  westward to the edge of the streets. Water -2.6 m, quays 0.22 m, 12 bridges. Its mesh must stay out of recorded bundles.
- **Metro** (ADR-143): one closed way of 12.7 km, 22 m up. 28 trains, 28 stops, 9 s at each and 30 s between. The course
  is in `metro-plan.ts`, the timetable in `life/aloft/timetable.ts`. The grand station is open to fly through.
- **Backdrop** (ADR-144): hills 12.6, 18.5 and 26 km away and five great works (`backdrop-works.ts`), in one mesh without
  depth. Add things farthest first.
- **Materials** (ADR-145): a surface is a row in `surfaces-clad.ts`, `surfaces-street.ts` or `surfaces-districts.ts`; a
  skin (`skins.ts`) says which surfaces a design wears; `plan.ts` gives each design its skin. Canyon: black and bronze
  glass. Works: brushed steel, gunmetal, violet titanium. Terraces: tinted glass, champagne. Garden Heights: satin
  aluminium, clear glass, gold.

## Flying and photographs

Only on computers (ADR-102, `ui/play/useOffered.ts`), by button or with F and P. Under the film the city's files are
fetched ahead, and the city is built on the click. Modest or slow computers are warned first and may fly anyway (ADR-147).

| | Keys | Gamepad |
|---|---|---|
| Faster; brake, then back up | W, S or up, down | RT, LT |
| Turn | A, D or left, right | stick |
| Nose up and down (to 50°), turn | the mouse, no button | stick |
| Boost | Shift | A or RB |
| Sink, rise | Q, E | D-pad |
| Next view: behind, in the seat, above, alongside | Space | Y |
| Photograph; leave | P; Escape | menu button leaves |

90 m/s flat out, 170 with boost (`camera/flight.ts`). The area is in `city/limit.ts`. Gates of light lead back to the
stops. "Mouse up points down" is kept in the browser (`hvs:flight-flip`).

## Without 3D

The film needs none. `html[data-city="flat"]` is for `?quality=off`, for data saving and less motion, and for devices that
get neither film nor live city (no films in the build and no graphics card, a lost context, an error): the same sections stand one under another over a still picture (`src/ui/city/flat.css`).
Without JavaScript, or if the app never starts, `PlainPage.astro` is the page.

## Changing things

- **Look at it first:** `npm run look` takes pictures from any place, with `npm run dev` running, on a computer with
  Edge and a graphics card: `npm run look -- <folder> hero=0 dam=-60,40,-1500>-4000,60,-1500`. A view is a place on the
  scroll or a place and a target. `LOOK_MOOD`, `LOOK_TIER` and `LOOK_FOV` change the rest (`scripts/look.ts`).
- **Where the camera goes:** `public/halcyon/paths/*.json`. **How long a stop or flight is:** `camera/holds.ts`; if a path
  takes longer or shorter, the seconds in `SHOTS` (`film/clips.ts`) too, which say what of it the film shows.
- **More or fewer roles on the thread:** `ROLES` in `camera/holds.ts`; the content needs at least as many.
- **A building:** its shape in `city/designs*.ts` (or `works*`, `terraces*`, `heights*`, `lows*`), its look in `skins.ts`,
  its place in the mix in `plan.ts`. **Something long on the ground:** `corridors.ts`.
- **Light and sky:** `engine/moods.ts`.
- **Then:** if a stop's view changed, `npm run capture:stills` and `npm run mist`; if the owner's name did,
  `npm run nameplate`; and new films, which is what visitors see (DEPLOY.md, section 10). To see the live city meanwhile:
  `?film=off`.
- **Check** at 1440 and 390 px wide, at dusk, by night and by day, then `npm run verify` and `npx playwright test city`.
