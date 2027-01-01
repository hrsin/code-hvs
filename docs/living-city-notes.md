# Notes on the living city (2027-01-01)

What the agents that built it reported, for whoever updates the tests, the docs and the build prompt. Delete this file once its facts are in `DECISIONS.md`, `SCENE.md` and `prompts/build-from-scratch.md`. ADR-136 and 137 are the last used; ADR-138 to 145 are free, in the order below.

## LC11, ADR-138: the Gates of Halcyon (replaces the opening of ADR-105 and the nameplate of ADR-106; keeps ADR-110's rule that phones don't wait)
- Owner's choice from mock-ups. Why: the old opening stood 5 to 11 s, stalled, showed the name twice and froze for 0.3 s at its end. Alternatives: letters that light up one by one, keeping the flight through the name.
- Two leaves of smoked glass and brass, sent in the server's HTML and only moved by the app. Nine pairs of lights follow real progress; the line below names the loader's stage (`copy.gates.stages` in `content.yaml`; the engine sends keys). The leaves part in 1.25 s (0.72 s on phones); the name leaves its plate word by word and becomes the headline. Any key, wheel, click, touch or Skip opens them. The camera glides forward 60 m (was 190). None with reduced motion, for links to a section, or a second time in a tab.
- The film's HEAD question is gone: the build says whether the wide films exist (flag in `astro.config.mjs`); a film that fails to load falls back to the live city. This changes ADR-137's text.
- Measured on the dev server: from "city ready" to a free page 1.7 s (was 3.2, live site); film 1.9 (3.5); phone, from the app's start, 1.4 (1.1). Longest wait about 8.6 s (9.2).
- Limits: a city slower than about 7 s is met by the still picture; a new name needs `npm run nameplate`; new stills want `npm run mist`; a pause of 100 to 150 ms remains just before the leaves move.
- Tests: `lockup.test.ts` and `sheet.test.ts` go; `nameplate.test.ts` and the nameplate part of `first-screen.spec.ts` are rewritten; look over the opening tests in `city-scene.spec.ts` (`.ui.is-ready` now means only "the gates have gone") and whatever fakes the HEAD request. New: `lightsAt`, `backAt`, `wordWay` (the words never cross), gates gone after a skip, none with reduced motion, the line over the name hidden while the gates are there.

## LC1, ADR-139: the roles on a screw thread
- Why: three panes at once hid the order of the roles. The thread turns and climbs with the scroll; one pane stands in front, the older one waits lower right; a step rolls the front one left and up (1.7 s). Dates lead each pane; the rail carries month ticks, year numbers and each role's stretch in its colour, and a fixed ring marks the time in view.
- One intent (wheel, touchpad, swipe, arrow key) is one role. Back from Projects cuts to the oldest role; menu, number keys and links go to the newest. Reduced motion: cuts. `engine.step` is new on every handle.
- Experience to Projects: 5.26 s (was 10.4), on the same line within 1.1 m.
- Rests on the page's scroll (T): 0; roles 3.0, 4.4, 5.8; Projects 8.9; Skills 12.72; Contact 16.78. `TOTAL` 17.8 (was 15.8).
- Film, seconds: hero 0 to 4; roles 10 to 13.5, 15.2 to 18.7, 20.4 to 23.9; Projects 33.1 to 37.6; Skills 49 to 52.5; Contact 76.1 to 80.6; the two turns backwards 80.6 to 84; end 84.3. City, film and recorder share `roleAt` (`camera/holds.ts`) and `filmAt`/`scrollAt` (`film/timing.ts`).
- Alternatives: a level rail under each pane; the heading in front of the panes. Limits: `ROLES` is the constant 3; the time scale differs between roles; a passing pane covers part of the heading for a moment; thin neon shimmers slightly mid-roll.
- Tests: `film.test` (FLIGHTS `[6, 9.2, 11.4, 23.6]`, LENGTH 84.3, paces `[1, 1.75, 1, 2]`, `restRange` counts stands), `joined.test` (the handle gains `rest` and `step`), `way`, `swipe`, `slimTree`. New: `roleAt`, `filmAt`/`scrollAt` there and back, steps through the roles, `billboard-time.ts`, `ROLES` against the content. E2E: the arrow keys stop three times at Experience.

## LC2, ADR-140: an icon Google can use
- `SiteIcons.astro`, in both layouts, also links `/icons/icon-192.png`: Google takes no SVG and advises more than 48 px. The .ico keeps `sizes="32x32"`: with all three sizes named, Edge fetches it beside the SVG. Alternatives: a new 96 px file; a larger .ico. Limit: Google promises nothing. Owner: Search Console, sitemap, request indexing, after the release.
- Tests: `seo-assets.spec.ts` gains `link[rel="icon"][type="image/png"]`, 192x192.

## LC4, ADR-141: flying
- W/S and up/down: faster; brake, then reverse. A/D and left/right: turn. Shift: boost. Q/E: sink, rise. Mouse without a button: nose up or down to 50 degrees, and turn; centred, the car levels out. Space: Behind the car, In the seat, From above, Alongside. Escape leaves, P photographs. Gamepad: RT/LT, A or RB boost, Y view, D-pad rise and sink. "Mouse up points down" is remembered (`hvs:flight-flip`, local only: the privacy text should name it if it lists browser storage).
- 90 m/s flat out, 170 with boost (was 145). Fixed small steps and critically damped springs: the same flight at 30 and 144 frames a second. The car steers away from walls, except where the way ahead is open (the station's portals).
- Alternatives: pointer lock (Escape would only free the pointer); hiding the car in the seat. Limits: five quick taps of Shift open Windows' Sticky Keys; an off-centre mouse keeps turning; keys alone can't pitch.
- Tests: `play.test.ts` expects "Come down (Shift)", now "(Q)"; `joined.test.ts`'s fake city needs `pilot: { view, flip }`. New: Spring, `bend`, Flight at 30 and 144 fps, brake then reverse, Space on a button, `readFlip`/`keepFlip`, a straight flight through a portal at x = 9 without touching, the project in front unchanged by a flight.

## LC5, ADR-142: the river
- A ring round the Herald's tower and one straight canal along z = -1500 to the road sheet's western edge. `city/river*.ts`, `engine/water*.ts`, `engine/ripples.ts`; the shared ground plan is `city/corridors.ts`. Water at -2.6, quays at 0.22; 12 bridges. One material: sky, invented house fronts, lamps and the Herald's glow are worked out in the shader. Alternatives: a second render, screen-space reflections, water laid over the road. Limits: bridges and boats are not mirrored; boats don't move; railings and the canal's mouth piers aren't solid. Phones: the ring with sky-only water. The water mesh must stay out of recorded bundles.
- Tests: `skylineWorker`, `phoneCity` again. New: `floorAt`/`withinWorld` over water, bank and street; no tower on the quays; the canal reaches the sheet's edge.

## LC6, ADR-143: the metro
- One closed way of 12.7 km that never crosses itself: avenue, grand station in the Herald's tower, branches to the Works (2 stations), the Terraces (3) and Garden Heights (3). 28 trains, 28 stops, one timetable (9 s stop, 30 s run). `city/metro*.ts`, `marks/hall*.ts`, `marks/portal.ts`, `timetable.ts`; `life/aloft/station.ts` became `city/metro-station.ts`. Why one way: no junction can collide. Alternatives: lines with timed slots; levels. The ground is cleared after planning, so the other buildings keep their places.
- The flight from Skills to Contact looks down on viaduct, river and portal, then finds the Herald: same 23.6 s and end poses.
- Limits: two straights past the junctions carry no trains; phones get lit doors in place of the hall.
- Tests: `beyond`, `film`, `phoneCity`, `skylineWorker`, `slimTree` again. New: the way never crosses itself, spacing of trains, no building within 4 m of a beam.

## LC7, ADR-144: the backdrop
- One mesh, one material, 11,720 triangles, drawn straight after the sky without depth: three ranges 12.6, 18.5 and 26 km away; Sunrise Arch (north-west), sky mast (north-east), terraced mount (east), viaduct (south), great dam (west, in line with the canal). Each face is the sky's own colour behind it, darkened. Rule: add things farthest first. Road sheet 13,500 m. Alternatives: drawing it in the sky shader; fogged meshes; a painted panorama.
- Tests, new: the same geometry on every build, indices within 16 bits, under about 12,000 triangles, the dam at `RIVER.z`, the mesh on the sun map's hide list.

## LC8, ADR-145: glass and metal
- `city/surfaces-clad.ts` replaces `surfaces-stone.ts`: six glasses, three steels, four aluminiums, dark bronze, three titaniums; bronze, copper, brass, gold, verdigris stay. Canyon: black and bronze glass. Works: brushed steel, gunmetal, violet titanium. Terraces: tinted glass, champagne and rose aluminium. Heights: satin aluminium, clear glass, gold. Skins are renamed (gilt, chrome, graphite, copper, onyx, umber, titanium, foundry, champagne, jade, lagoon, pearl). Reflections of invented neighbours in `engine/mirror.ts`, off on phones. No new material, pass or triangle. Alternatives: a probe or screen-space reflections; new scans.
- Tests, new: every skin's surfaces exist; `glazeOf` gives a valid coating.

## Joined (LC9)
Frame times, high, dusk, 1280x720, RTX 5060, before and now: hero 10.6 and 12.6 ms; Experience 10.2, 12.1; Projects 8.9, 10.1; Skills 7.0, 7.4; Contact 8.2, 8.8; free flight 8.8, 10.5. Not checked: a real phone, a weak computer, Firefox, Safari. `npm run look` takes pictures of the city from any place.
