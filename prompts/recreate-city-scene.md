Build a cinematic, scroll-driven 3D city portfolio in three.js. It is one continuous camera flight through a futuristic megacity that works by day and by rainy night, and visits five places: the skyline, an experience tower, a race car on a plaza, a circuit-board tower, and a studio 138 m up. It must look like a film plate, not a WebGL demo.

Work through the whole brief without stopping to ask. Where it gives a number, use it. Where it doesn't, choose what a real city would do. Items marked **[NEW]** go beyond the version this is based on, and matter as much as the rest.

# 1. Rules

- Vite, TypeScript (strict), three.js r180 or later, `WebGLRenderer`, GLSL. Use the addons that ship with three. No React, no physics library, no other runtime dependency except the fonts (`@fontsource/chakra-petch`, `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono`).
- **No downloaded models, textures, HDRIs or sounds.** Every mesh is built in code, every texture is generated at load (canvas or a GPU pass), every reflection is captured from the scene itself, every sound is synthesised.
- 1 unit is 1 metre. Y is up. The avenue runs toward -Z. All randomness is seeded (mulberry32), so the city is identical on every visit.
- Original designs only: no real brands, logos, car marques or film insignia.
- All personal text comes from one `content.ts` (section 11). Invent no facts, numbers or employers.
- Structure: `engine/` (renderer, camera rig, timeline, daylight, post, quality, picker), `world/` (one file per system, each returning `{ object, update?, day?, dispose }`), `modes/` (drive, inspect, photo), `ui/` (DOM overlay). Dispose everything.

# 2. City plan

**Avenue** centred on x = 0: road half-width 13 (three 4.3 m lanes each way), then 6 m pavements, so buildings front at |x| = 19. **Cross streets** at z = 60 - 90k, half-width 9 including pavements (road half 6). **Blocks** are 76 wide in x, on a 94 m period, 7 columns per side, from z = 160 to z = -1500.

Fill each block with lots 12 to 30 m deep, in 1 or 2 rows, mostly sharing walls, with 15% narrow alleys. Front-row heights are 60 to 125 m plus a rare tall outlier. Rows behind are 95 to 190 m, plus up to 540 m more near downtown (a Gaussian centred on z = -650, width 520). Beyond the grid, put a ring of about 560 simple distant megastructures at a radius of 820 to 3300 m, 200 to 900 m tall, and at most 380 m below the moons.

**Keep-outs.** Sample the whole camera path first. No tower may come within 12 m beside it or 14 m below it. Leave these areas (x, z) empty for landmarks: (19..95, -291..-219), (19..95, -471..-399), (-95..-19, -651..-579), (19..95, -831..-759). Cap heights at 135 m for |x| < 95, z -1100..-831, and at 115 m for x -95..-19, z -205..-125.

**Elevated layers**
- Metro viaduct down the avenue, deck top at y = 42, 11 m wide.
- Maglev line crossing at z = -480, y = 24: six 17 m cars at 42 m/s, with cyan under-glow.
- Expressways crossing at z = -210, -660 and -930, at y = 72, 88 and 62: 14 m wide, amber or cyan edge strips, streams of head and tail lights. Build one only where it clears the camera path.
- Enclosed skybridges between facing towers, up to 160 sagging cables, pipes and gantries on side walls, and six roof gas flares that light nearby walls.

# 3. Building kit: 45 procedural designs

Write a small mass-modelling library: chamfered box, inset panel, bump-out pod, prism with N sides, taper, twist, ledge, fin, louvre stack, stepped mast, roof plant. Build each design once, then instance it with `BatchedMesh`, stretched to its lot. Choose the design whose proportions fit the lot, with some randomness so neighbours differ. Every wall carries attributes for metres along the wall, wall width, bottom, top and surface kind, so windows land in whole bays and never cross a corner.

Sizes are width x height x depth in metres. "Body" is the roof height without the mast.

**Blocks**
1. 26x67x27: two stacked halves, the lower slightly wider; chamfered corners; saddle roof rising to a trapezoid plant room.
2. 31x70x29: one corner notched on the upper half; truncated-pyramid mansard top.
3. 25x70x23, body 58: plain shaft, shallow twin panels on the lower half, two tapered chimneys with thin flues.
4. 27x69x28: chamfered seam at mid-height, one upper corner cut back, low stepped plant.
5. 28x69x28: as 4, with the roof plant made of parallel ribs.

**Offices** (about 40x124x41, chamfered, low roof plant)
6. Five horizontal bands on one face, two inset panels on the next.
7. Four stacked cubes, the lower two split by a vertical groove.
8. A four-tier louvre stack low on one side, and a sunken roof well.
9. A pod hanging off one side at 55 to 75% height, and three roof blocks.
10. A chamfered cap storey, a pod on each of two faces at different heights, and a short mast block.
11. Two halves, a full-height corner slab, one low bay pod.
12. Lower half with three pilasters under a projecting shelf; roof chimney and trough.
13. Lower half with four pilasters; split roof with an open chimney.
14. 35x122x36, body 104: full-height groove, three-step mast.
15. Two halves, a small mid-height shelf, twin trapezoid plant rooms.

**Skyscrapers** (about 200 m to the mast tip)
16. 28x26, body 143: pure square shaft, needle on a two-step base.
17. 30x45, body 173: two fused chamfered slabs of different heights, a mast on each.
18. 52x27, body 167: broad slab with one giant framed inset panel, stepped needle.
19. 22x23, body 167: slender square shaft, two needles.
20. 13x64, body 168: thin blade, two pods on its narrow edge.
21. 62x54, body 142: three stacked cubes with deep chamfered joints, the middle one split.
22. 35x64, body 167: paneled main shaft with a narrower ribbed shaft against it, about 15% shorter; five masts.
23. 26x46, body 128: main shaft with a thinner separate shaft beside it, one tall needle and several whips.

**Media towers** (about 147 m to the tip)
24. 82x87, body 126: irregular polygon prism, angled blade parapets, block mast.
25. 52x60, body 121: three-sided tapering spire, panel strips along one edge.
26. 63x63, body 110: square tapering trunk in four segments, cluttered roof, two-step mast.
27. 66x58, body 110: six-sided taper with off-centre stepped mast.
28. 48x54, body 108: three-sided taper ending in a flared V-shaped parapet.
29. 45x38, body 100: eight-sided, barely tapering, 48 m mast.
30. 62x73, body 115: sharp triangular wedge with parapet fins along two edges.
31. 67x78, body 127: triangular prism whose upper half oversails the lower by 1 m.

**Corporate giants** (about 285 m)
32. 71x160, body 212: three square shafts joined by lower link blocks, each with a stepped mast.
33. 51x50, body 213: a totem. Wide block to 25%, pinched necks, a heavier block at 58 to 78%, tapered crown, spire.
34. 79x111, body 282: two triangular blades side by side, one 15% shorter, both with knife-cut tops.
35. 80x75, body 251: hexagonal podium (10%), narrow neck, finned hexagonal shaft, notched crown.
36. 59x59, body 262: narrow foot widening upward, hung with panel pods, waisted at 35%.
37. 70x65: three stacked clustered-column drums, each 16-sided and faceted, at 100%, 80% and 60% width, breaking at 35% and 67% of the height, topped by a ring of small blocks and masts. **This is the experience tower.**
38. 116x112, 290 tall: a triangular-plan tower that twists about 90 degrees as it rises, faced in giant flat triangles.

**Slab flats** (about 30x74x91)
39. Long ledges at uneven floors, a trough and a skylight on the roof.
40. Broken ledges with small end pods, two tapered plant rooms.
41. Lower third built of brick-like offset boxes, two long roof lights.
42. Two slabs sliding past each other in plan, gridded skylight.

**Features** (at most four of each, near the avenue)
43. 56x130x58: shouldered tower with a narrower head, a full-height slit, and a huge concentric turbine port from which a pipe projects.
44. 33x110x38: three-step podium to 38%, a pinched neck wrapped in pipe loops, then about 14 floors as separate thin slabs with deep shadow gaps.
45. 44x120x70: stepped podium with a flared ledge, narrow neck, large rounded body, a slab fin on one side and two sign panels on the roof.

The mast heights above are the original ones, and they are too long. Keep the bodies as given, but put masts on only half the towers that have them, none longer than 20% of the body, none thinner than 0.4 m, and all built as lattice or stepped tube.

# 4. Landmarks

**Experience tower**: design 37, 70 m wide, 330 m tall, at (56.4, -258.5). Black mirror glass, hair-thin cyan light along its edges, almost no lit rooms. On its west face hangs a 34x58 m smoked-glass sign centred at (27.5, 150, -255), facing -X: neon tube border, title EXPERIENCE with the small line 経歴 · LOG, and the roles on a vertical rail, newest first.

**Projects plaza**: an 18x18 m dark polished platform centred at (32, -432). On it, a turntable 0.12 m high and 2.7 m in radius, with a brushed-metal edge and a fine LED line. Behind the car, five curved glass panels (3.4 m tall, 400:520) stand on low feet on a 6.4 m arc, one per project, with live-drawn faces. From the top of the front panel a thin fibrous beam of light rises 40 m with sparks climbing it.

**The race car** (Formula Student electric, race number E16, real scale):
- 2.95 m long, 1.55 m wheelbase, 0.62 m half-track, tyre radius 0.235 m.
- Lofted monocoque from about ten superellipse sections. Coral (#f0643a) to red (#d9284a) wrap, white nose top, black belly.
- Three-element front wing with orange endplates. Four-element stacked rear wing with tall carbon endplates, red lower panels and number plates. Real aerofoil sections.
- Double wishbones, push rods, gold-spring dampers lying on the nose, slick tyres on three-spoke rims, roll hoops with rear stays, headrest, seat, steering wheel, sidepods with finned intakes, undertray with fences, accumulator box behind the seat.
- **[NEW]** carbon weave with clearcoat, tyre sidewall lettering and scrubbed tread, brake discs, harness, bolts, cable looms, panel gaps, dust behind the wheels.

**Circuit tower**: 40x40x230 m at (-56, -615), with a stepped crown, two glowing rings and a 46 m spire. Its walls are a circuit board: copper traces, vias and chip outlines, with signal pulses climbing each trace in cyan and lime. Dark at night, PCB green with sunlit copper by day. Four data-stream tubes arc away to the west. A 22x30 m lime hologram, SKILL TREE, hangs beside it.

**Studio tower**: at (52, -795). A 50 m rounded-corner podium with vertical piers and ledges to y = 46, a set-back tier to y = 56, four stout legs, then inverted-pyramid capitals to y = 77. Above them a 25x28 m chamfered glass shaft (x 26..51, z -818..-790) with 5.4 m floors rises to y = 203, with an open steel frame on the roof to y = 210.

**The studio** is a real hole in that shaft: x 31..40.5, z -818..-810.5, floor y = 138, 4 m high. The south wall is glass in three panes, with a thin cyan light line round the outside.
- Dark concrete walls, walnut slats on the back wall with a magenta wash, a neon ONLINE sign, warm ceiling coves, a walnut shelf of objects, a floor lamp, a plant.
- A low modular L-shaped sofa: four plump seat blocks with a chaise, soft creased fabric in warm grey, teal cushions, a dark rug. Model the folds with cloth-like displacement.
- An ivory sculpted desk at (35.75, -815.6), facing the glass: raised screen deck, curved front rail, faceted wing legs with triangular cut-outs, glowing platform edge. One wide curved monitor and two vertical ones, backlit keyboard, mouse, mugs, headphones, a ring sculpture, two tall speakers, and an ivory shell chair turned away as if someone just stood up.
- Live monitors redrawn at 8 fps while the camera is near: a CAN bus log with cell-voltage bars, a LiDAR sweep, a firmware build and test log. They are set dressing: label them SIMULATION.
- Outside the glass floats a magenta hologram, OPEN CHANNEL.

**Sky**: a near moon, radius 600 at (-850, 1400, -6300), with grooved pale and dark terrain, and a far ice moon, radius 260 at (1950, 1850, -9150), with rust-red fractures and a thin ring. Both keep the same phase and stay faintly visible by day.

# 5. Things that move

- **Escort train**: three 15 m amber and charcoal metro cars with chamfered shells, lit interiors, twin marker lamps and a red LED board reading LINE 7 ▸ PLAZA. The scroll drives it from the station at z = -180 to the one at z = -400, and the camera rides beside it. A four-car through train loops on its own on the other track.
- **Ground traffic**: about 70 cars with car-following and an 18 s signal cycle that the visible traffic lights obey. **[NEW]** six different body shapes, brake lights that respond, wheels that turn, spray behind them in rain.
- **Flying cars**: 16 at y = 75 to 230. An original long-bonnet grand-tourer coupé, 5.4 m long, with four rounded thruster pods in place of wheels, slim head bars and a full-width tail bar, six deep paints and long light trails.
- **People**: about 140 on the pavements, with umbrellas in rain and none in sun. **[NEW]** articulated low-poly figures with varied height, clothing and gait, instanced. No capsules.
- **Street**: lamps every 32 m, signals, blade signs, shopfront signs, roof billboards, and about ten large LED walls and lightboxes with invented adverts (NIGHT MARKET, KAIROS, SYNTH LIFE, ORBIT AIR, RIOT RADIO, ラーメン, 電脳).
- **Air**: aircraft-warning lamps, eight slow rooftop light beams, 16,000 rain streaks that wrap round the camera and never fall indoors.

# 6. Realism [NEW]

The original has these specific faults. Fix every one:
- Towers wear one small window grid edge to edge, in flat pastel colours, so they look like wallpapered boxes.
- At night most of the city is black and hardly any windows are lit; the far ring is a flat maroon cut-out.
- By day the neon still outlines buildings, and the plaza is an empty grey floor with dark slabs on it.
- Masts are absurdly long and hair-thin.
- The studio furniture looks like unpainted plastic.

**Facades.** Patch `MeshStandardMaterial` so towers share the scene's lights, shadows and fog.
- Give each tower one of at least eight systems: unitised curtain wall, punched concrete, ribbon windows, brick infill, deep fins, louvred plant, balconied flats, metal cassette. Vary bay width, floor height, spandrel and mullion depth.
- Break up every facade vertically: a tall lobby, a podium, plant floors every 15 to 25 storeys, a distinct crown. Nothing repeats from pavement to roof.
- Within 150 m of the camera path use real geometry for mullions, sills, balconies, air-conditioning units, downpipes and awnings. Beyond that use parallax and normals, fading to an averaged colour before the grid is smaller than a pixel, so nothing shimmers.
- Behind the glass, use interior mapping: rooms with ceilings, lamps, furniture, blinds at different heights, curtains, and a few moving silhouettes and TV flicker. Each pane tilts slightly, so reflections break up pane by pane.
- Weather everything by cause: streaks below ledges, soot in corners, splash dirt at the base, rust under fixings, sun-faded upper floors, patched panels.
- Day colours are those of real materials: albedo 0.05 to 0.6, low saturation, most towers grey, buff, glass or dark metal, about one in ten a strong colour.

**Generated materials.** At load, render tileable albedo, normal, roughness and AO sets on the GPU: asphalt with aggregate, cracks, patches and tyre-darkened lanes; paving; precast and board-marked concrete; brick; brushed and painted metal; carbon weave; walnut; woven fabric. Vary them at two scales to hide tiling. No surface has constant roughness.

**Light.**
- Day: late-morning sun, direction toward it (-0.122, 0.809, 0.575). Cascaded shadows near the camera, one baked 4096 map for the static city. Physically based sky, and warm light bounced from sunlit walls into shaded streets.
- Night: moonlight, plus a real contribution from the city. Bake a top-down emissive map of signs, lamps and shopfronts at three heights, blur it by height, and use it to light walls, ground, cars and people, so every sign colours what is near it.
- Light 25 to 45% of night windows, in believable patterns: whole office floors, scattered homes, dark plant levels. Colour temperatures from 2700 to 5000 K, with only a rare coloured one.
- Neon is an accent on about one tower in eight, not an outline on everything. By day it is switched off or barely visible.
- Capture reflection probes for the avenue, plaza, studio and car, by day and by night, and blend by position.

**Air.** Height fog with aerial perspective that shifts far towers toward the sky colour, half-resolution ray-marched volumetrics that take sun shadows and night sign colours, steam from street vents, low cloud drifting through the tallest towers, and layered clouds whose shadows cross the city.

**Wet and dry.** One wetness value drives everything: darker albedo, lower roughness, puddles in real low spots and gutters, ripples, drips from ledges, beads and running trails on glass that refract the view. Planar reflections on the avenue blur with roughness and stretch vertically. After rain the ground dries unevenly.

**Lens.** HDR pipeline in this order: ground-truth AO, bloom with a high threshold and wide soft falloff, depth of field (off on the skyline, gentle at the car and desk), slow auto-exposure with limits, AgX tone mapping, a separate day and night grade, light vignette, fine grain, antialiasing. Chromatic aberration only at the far corners, and no lens dirt. Add slight handheld drift and a small overshoot when the camera settles.

**Scale cues.** Street furniture, litter, road markings, manholes, bus stops, trees with wind, birds by day, washing lines, roof water tanks, window cleaners' cradles.

# 7. Day and night

One value from 0 (night) to 1 (day) drives sky, sun, fog, windows, signs, lamps, rain, umbrellas and grade. The change takes about 3 s, through a warm dawn. Open by day and remember the visitor's choice. Night fog is #0b0716 with an amber horizon; day fog is #8fb0c4 with a pale dusty horizon. Accents: cyan #19f0ff, magenta #ff2bd6, violet #8a4dff, amber #ff9a3c, lime #b6ff3a, ivory #efe9dc.

# 8. The flight

Page scroll maps to a timeline of holds and flights, in screens:
hero hold 1.0, flight 2.6, experience hold 1.3, flight 1.9, projects hold 1.5, flight 1.7, skills hold 1.3, flight 1.9, contact hold 1.7.

Use centripetal Catmull-Rom splines, one for position and one for look-at. Ease each flight in and out, damp the camera behind the scroll, and drift slowly toward the subject during holds. The pointer adds small damped yaw, pitch and parallax. `shift` moves the subject sideways in the frame, as a fraction of its width, to make room for text (positive is right).

| # | position | look at | fov | shift |
|---|---|---|---|---|
| 0 **hero** | 90, 440, 400 | -30, 290, -1000 | 52 | 0 |
| 1 | 2, 175, 130 | 4, 70, -150 | 52 | 0 |
| 2 | 0, 95, -60 | 24, 55, -250 | 54 | 0 |
| 3 | 1, 62, -170 | 29, 125, -255 | 60 | 0 |
| 4 | -5, 132, -192 | 29, 255, -261 | 58 | 0.05 |
| 5 **experience** | -62, 150, -172 | 29, 150, -255 | 48 | 0.2 |
| 6 | 11, 50, -205 | 1.5, 44, -262 | 50 | 0.05 |
| 7 | 17, 26, -398 | 28, 3, -432 | 46 | 0.18 |
| 8 **projects** | 23.1, 2.35, -425.8 | 32, 2.35, -432 | 40 | 0.2 |
| 9 | 12, 46, -466 | -10, 80, -560 | 48 | 0.05 |
| 10 **skills** | 10, 104, -520 | -36, 116, -619 | 52 | -0.2 |
| 11 | 4, 132, -700 | 24, 138, -840 | 50 | 0 |
| 12 | 18, 140.4, -846 | 34, 139.6, -818 | 50 | 0 |
| 13 | 32.6, 139.9, -823 | 35.75, 139.1, -815.6 | 52 | 0 |
| 14 | 33.2, 139.8, -815.1 | 35.75, 139, -815.8 | 54 | 0.1 |
| 15 **contact** | 36.9, 139.9, -812.4 | 32.8, 136.5, -865.6 | 54 | 0.2 |

In the middle of the flight from 5 to 8, blend to riding beside the escort train: 17 m behind its head, at x = 11, y = 46.2, looking down the line. The last flight passes through the studio's west pane; open it, or fade it, as the camera arrives. On portrait screens put text below the subject and widen the fov, to 75 at most.

# 9. Interaction

**Core**
- Hovering a landmark lights it, speeds up its animation and shows a label. Clicking flies there. Clicking the moon returns to the top.
- A side rail and keys 1 to 5 jump between sections. The URL hash follows.
- The project arc can be dragged, thrown, stepped with arrows, or left to turn by itself. Clicking the front panel opens that project, with the camera pushing into the panel as the page takes over.
- A sky dial: drag the sun or moon round it to scrub the time of day. **[NEW]** include sunrise and golden hour, not just two states.
- A liquid brush: on desktop, moving the mouse paints a short-lived fluid lens that shows the other time of day inside it.

**[NEW] Drive mode.** "Drive the car" on the plaza takes the race car off its stage: WASD, arrows or a touch stick, a chase camera, arcade bicycle-model handling with weight transfer, tyre smoke, skid marks, spray in rain and a synthesised electric whine. Roads near the plaza are drivable, and traffic yields. Add knockable cones, a short lap marked out with a timer, and glowing gates that fly you to each section. Esc returns to the tour exactly where it left off.

**[NEW] Inspect the car.** Orbit it, then pull a slider to explode it into labelled assemblies: aero, chassis, suspension, accumulator, electronics. Selecting the electronics lifts out a six-layer board whose layers separate. Labels name parts only; claims come from `content.ts`.

**[NEW] The desk works.** Click the main monitor and the camera docks to it. The screen becomes a real, accessible DOM terminal with `help`, `about`, `projects`, `open <name>`, `skills`, `contact`, `day`, `night`, `drive` and `clear`, with history and tab completion.

**[NEW] Skills you can trace.** Hovering a skill sends a pulse up its trace on the circuit tower and lights the projects that used it. Unrelated traces dim.

**[NEW] The city reacts.** Clicking a sign makes it stutter and spark, clicking a flying car makes it dip and flash, pedestrians look up at a low pass, and holding the pointer down in rain slows the drops round the cursor.

**[NEW] A reason to look around.** Hide five sensor nodes along the route, with a small counter. Finding all five starts a 20 s drone show above the avenue that draws the owner's initials.

**[NEW] Sound**, off until asked for: rain, wind that rises with height, a traffic bed, train passes, sign hum near signs, and a muffled city inside the studio. All positional, all synthesised, with one mute button.

**[NEW] Photo mode** (P): free camera within safe bounds, focal length, focus, time of day, rain, hide interface, save PNG.

Every mode needs a visible exit, works with touch, and never traps the scroll. The five sections are the point: a visitor who touches nothing but the scroll still sees everything important.

# 10. Interface, access and speed

- The overlay is real HTML: sharp dark glass cards by night and pale ones by day, Chakra Petch headings, IBM Plex Sans body, IBM Plex Mono labels. Body text meets 4.5:1 contrast over any frame. All content can be reached by keyboard and screen reader without the canvas.
- `prefers-reduced-motion`: cut between stations, no drift, shake, rush blur or autoplay.
- Tiers: **high** (all effects, pixel ratio up to 1.75), **medium** (no volumetrics, cheaper AO, 9,000 drops, 44 cars, 90 people), **low** and **phone** (no post chain, one shadow map, 4,500 drops, 24 cars, 40 people), **off** (no WebGL2: the same content over a still captured from this scene). Lower the resolution first, then the tier, when frames run slow.
- Targets: 60 fps at 1080p on an RTX 3060-class card on high, 30 fps or better on a recent mid-range phone. Under 400 draw calls in the main pass.
- Show the hero view first, then build the rest in slices of under 8 ms. Generate textures and geometry in workers where possible. Compile shaders with `compileAsync`. Skip any system the camera cannot see.
- Debug URL: `?at=<timeline>&day=<0..1>&quality=<tier>&ui=0&stats=1`.

# 11. Content (`content.ts`)

- **Name:** Harshvardhan Singh. **Title:** Software Engineer. **Place:** Mumbai, India. **Email:** `CONTACT_EMAIL` (placeholder).
- **Roles**, all at Orion Racing India, a student engineering team: Lead, Embedded Systems & Driverless Team (Mar 2025 to Sep 2026); Senior Data Acquisition Engineer (Apr 2024 to Jan 2025); Senior BMS Firmware Engineer (Sep 2023 to Apr 2024).
- **Projects:**
  1. 6-Layer ECU, #7fb2ff: five-plus 2-layer boards consolidated into one 6-layer board built around an STM32H753. 20x faster processing, 8x faster inter-node transfer. Tags: STM32H753, CAN FD, USB FS, 2.4 GHz.
  2. Perception, #ff6b5e: real-time LiDAR and stereo-vision fusion for the team's first driverless prototype. Tags: MRS1000 LiDAR, stereo-vision cameras.
  3. Lap Analysis, #7fe0c0: Python pipelines for filtering, decoding and performance evaluation. 3x faster lap analysis. Tag: Python.
  4. Verse, #c3a6ff: a desktop job tracker that uses Google Gemini to parse postings and resumes. Tags: React, Electron, PostgreSQL, Gemini.
  5. Orion Website, #ffb27a: a responsive team website. Tags: React, Node.js, JavaScript, Vercel.
- **Skills:** Software (Python, Rust, C/C++, Git, Linux & shell, React, JavaScript, Node.js, Flutter, Dart). Embedded (RTOS, STM32CubeIDE, Arduino, SPI/I2C/UART, mixed-signal PCB design, Altium). Data & networking (CAN bus / DBC, asammdf, ROS, SQL). AI/ML (PyTorch, NumPy, Pandas, scikit-learn, data analysis, RAG, Docker). Web (Astro, TypeScript, Three.js, GSAP, design systems, motion design).
- **Skill to project links:** Python → 3; React → 4, 5; JavaScript and Node.js → 5; Arduino, PCB design and CAN bus → 1; SQL → 4; data analysis → 3. Show no link for the others.

# 12. Order of work, and how to check it

Build in this order, and keep the app running at every step:
1. Renderer, timeline, camera rig, debug URL, grey-box city with the keep-outs.
2. Building kit. Render a contact sheet of all 45 designs and compare each with its description.
3. Facades, generated materials, day and night lighting, sky, air.
4. Street, metro, traffic, people, signs, rain.
5. Landmarks: experience tower, plaza and car, circuit tower, studio.
6. Lens, reflections, wetness, grade.
7. Interface and core interaction, then drive, inspect, terminal, skill tracing, reactions, nodes, sound, photo mode.
8. Tiers, loading, accessibility, disposal.

After each of steps 2 to 7, take screenshots at all five stations and at mid-flight on the metro, by day and by night, at 1440x900 and 390x844. **Look at them critically** and fix the worst three things before moving on. Ask of each: would this pass as a photograph at thumbnail size? Does anything repeat, float, intersect, shimmer or look like bare plastic? Can I tell how big things are? Is the text easy to read?

It is finished when:
- all 45 designs, five landmarks, five sections and every mode exist and work, with no placeholder boxes;
- each fault listed in section 6 is visibly gone;
- no tower blocks the camera at any scroll position, checked by ray casts along the path;
- the console is clean, `tsc --noEmit` and the build pass, and repeated mount and dispose leaks nothing;
- measured frame times are reported for each tier, naming the machine, with anything that missed its target stated plainly.

If you run short of room, cut the number of extras in section 9, never the quality of sections 3 to 6. Finish with a short list of what was built, what was cut and what you could not verify.
