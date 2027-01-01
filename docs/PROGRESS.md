# PROGRESS: Live build state

> Claude updates this file after **every** task (see CLAUDE.md §1.2).
> It is the source of truth for "where are we?". Git is the source of truth for "what exists?".

## Current state
- **Current phase:** 11-deploy-and-porting-docs
- **Current task:** the live site works: contact form, lab sign-in and Night as the saved default (owner, 2026-12-29). What remains is under "Next step".
- **Status:** IN PROGRESS   <!-- NOT STARTED | IN PROGRESS | BLOCKED | PHASE COMPLETE -->
- **Next step (precise):** (1) The owner runs the history cleanup and sends the week's saved summary ("Questions for owner"), and may set up Google sign-in (DEPLOY.md §8). (2) The project details, which the owner sends last. (3) T7 wrap-up.
- **Last verify result:** PASS (2027-01-01, branch `feat/living-city`: 1,201 unit tests; e2e: LC9 on the task board). Before: PASS (2026-12-30, branch `feat/dusk-default`: 1,090 unit tests; e2e site-theme, lab-theme, city-nav, seo-assets, about-page, first-screen, contrast, a11y and shell on chromium and pixel-7: 216 passed; other specs, projects and Lighthouse not run). Before: PASS (2026-12-30, branch `claude/relaxed-planck-mswayn` with `main` merged in: 1,089 unit tests; e2e city-scene, city-load, city-nav, city-no-card and first-screen on chromium and pixel-7: 110 passed, 7 skipped; other projects and Lighthouse not run). Before: PASS (2026-12-26, branch `claude/loving-hopper-26fnac`: 986 unit tests; e2e city-scene and city-load on chromium and pixel-7, and the analytics, a11y, seo, contact and shell specs on chromium pass, 6 skipped; other projects and Lighthouse not run). Before: PASS (2026-12-26, branch `perf/phone-shaders`: 959 unit tests; e2e city-scene, first-screen, contact and shell on chromium and pixel-7: 104 passed, 6 skipped; other projects and Lighthouse not run). Before: PASS (2026-12-26, branch `perf/short-opening`: 955 unit tests; e2e city-scene, first-screen, contact and shell on chromium and pixel-7: 104 passed, 6 skipped; other projects and Lighthouse not run). Before: PASS (2026-12-26, branch `perf/phone-city`: 953 unit tests; e2e city-scene, contact and shell on chromium and pixel-7: 82 passed, 4 skipped; other projects and Lighthouse not run). Before: PASS (2026-12-26, branch `feat/search-metadata`: 948 unit tests; e2e on chromium, pixel-7, webkit and firefox for the specs it touches: 317 passed, 3 skipped; Lighthouse not run). Before: PASS (2026-12-26, branch `fix/page-structure`: 934 unit tests; e2e: all of chromium and pixel-7 pass, 7 skipped; webkit, firefox and iphone-14 on the specs it touches; Lighthouse not run). Before: PASS (2026-12-22, branch `feat/day-default`: 892 unit tests; e2e on chromium and pixel-7 pass, 3 skipped; other projects and Lighthouse not run). Before: PASS (2026-12-22, branch `perf/staged-loading`: 892 unit tests; e2e on chromium and pixel-7 353 passed, 3 skipped; other projects and Lighthouse not run). Before: PASS (2026-12-22, branch `perf/mid-gpu`: 890 unit tests; e2e on chromium and pixel-7 351 passed, 3 skipped; other projects and Lighthouse not run). Before: PASS (2026-12-20, branch `feat/lab-analytics-widgets`: 860 unit tests; e2e analytics, lab-analytics and a11y on chromium pass; other projects and Lighthouse not run). Before: PASS (2026-12-17, projects page: 496 unit tests; e2e on chromium and pixel-7 all pass, 3 skipped; Firefox, WebKit and Lighthouse not run). Before: (2026-12-15, neon-deck branch: 450 unit tests; e2e on all five projects 515 passed, the one Firefox timeout then fixed and re-run green; Lighthouse not run)
- **Last commit:** 0bdeebb (Merge PR #12, feat/lab-redesign)

## Phase overview
| # | Phase | Status | Tag |
|---|-------|--------|-----|
| 01 | Bootstrap & tooling | ✅ | phase-01-complete |
| 02 | Design system (tokens, components, behaviors) | ✅ | phase-02-complete |
| 03 | Content layer (resume → structured data) | ✅ | phase-03-complete |
| 04 | App shell, loader, page transitions | ✅ | phase-04-complete |
| 05 | 3D engine foundation | ✅ | phase-05-complete |
| 06 | 3D scene content & interactivity | ✅ | phase-06-complete |
| 07 | Landing page sections | ✅ | phase-07-complete |
| 08 | Detail pages & contact | ✅ | phase-08-complete |
| 09 | Lab (private), feature flags, AI/RAG future slots | ✅ | phase-09-complete |
| 10 | Quality: a11y, perf, SEO, tests, mobile | 🟡 | |
| 11 | Deploy & porting docs | 🟡 | |

## Task board (current phase)
### Film first: information fast, the 3D city second (branch `feat/film-first`, ADR-146 on; owner, 2027-01-01)
Why: the film stood still 2 s after the gates opened, strong computers waited 7 s for the 3D city, and the flights took 5 to 12 s. The owner chose the whole plan: film up to 4K for everyone, always moving; gates open at once; flights of 2 to 3 s; the 3D city prepared in the background and built on the click; a warning on weak graphics in place of a refusal. Work without a graphics card runs in cloud sessions.
- [x] FI0 — The film's pieces and sizes, the table everyone goes by: `core/city/film/clips.ts` — DONE (the commit that adds this line)
- [x] FI1 — Page: clips in place of one film, a size for each device, gates that open at once, short flights, direct ways to the content (cloud, branch `fi/player`) — DONE, joined 9d27b09
- [x] FI2 — The 3D city prepared in the background, built on the click, a warning on weak graphics (cloud, branch `fi/prepare`) — DONE, joined 6d395d9
- [x] FI3 — Recorder for loops and 4K, all clips recorded, encoded and packed (this computer) — DONE: 405 clips in 27 archives, 2.2 GB, release `city-film-3`
- [x] FI4 — Joined, looked at, measured (RTX 5060, Radeon 610M, emulated phone) — DONE (the commit that adds this line)
- [x] FI5 — Tests, docs and build prompt (cloud), release `city-film-3` published, Vercel built the preview with all 27 sizes. Verify PASS (1,307 unit tests). E2e on chromium with the graphics card: city-scene, city-nav, first-screen, city-load, city-no-card, opening, home 85 pass; the two that need films pass in a build with films; other projects and Lighthouse not run here — DONE (the commit that adds this line). Owner: try the preview on a phone, review and merge
- [x] FI6 — The whole travel route in the film again (owner, on the preview); another push on the way lands at once; flights recorded again, release `city-film-4` — DONE (the commit that adds this line). Owner: try the new preview, then merge PR 55
- [x] FI7 — The owner saw cuts only: flights that were not downloaded yet were left out, and going on turning the wheel skipped them. Now they play while they load, and a skip has to be meant — DONE (the commit that adds this line)

### The living city: the owner's list of 2027-01-01 (branch `feat/living-city`)
How it is worked (owner): one agent to a task, each on a branch `lc/<name>` in its own worktree, and one that joins them. The tests are updated and run once, when every task is in; until then a branch is only type-checked and linted. Then the films, the stills, the build prompt and the docs. The river, the metro and every builder share `city/corridors.ts`. What needs no graphics card runs in Claude's cloud sessions (owner, 2027-01-01): the unit tests, docs and build prompt of LC9 and LC10, from the pushed `feat/living-city` once it is joined. Pictures, browser tests of the 3D city, films and stills stay on this computer.
- [x] LC0 — Shared corridors, `npm run look` for pictures of the city from any place, worktrees run on the main packages — DONE (the commit that adds this line)
- [x] LC1 — Experience: the roles roll round the tower one by one as the page is scrolled; a shorter way to Projects — DONE 3843603 (branch `lc/experience`, not joined yet)
- [x] LC2 — The icon in Google's results — DONE d1ff866 (branch `lc/icon`, not joined yet). Owner, once it is live: Search Console, then request indexing
- [x] LC3 — The loading screen: the old one is gone; the name in the mist stands 5 to 11 s on a computer. Five suggestions with mock-ups given to the owner; nothing built — DONE (report only)
- [x] LC11 — The opening becomes the Gates of Halcyon: art-deco gates of dark glass and brass slide open onto the city, the flight through the name goes (owner's choice, 2027-01-01) — DONE 8751ed8 (branch `lc/opening`, not joined yet)
- [x] LC4 — Flying: WASD, Shift, Space for the view, the mouse to point — DONE 2167ab5 (branch `lc/flight`, not joined yet)
- [x] LC5 — A river round the Herald's tower, and a canal to the edge — DONE d61c52c (branch `lc/river`, not joined yet)
- [x] LC6 — Metro branches, and a grand station in the Herald's tower; the flight to Contact looks down on river and station — DONE 346e51e (branch `lc/metro`, on top of LC5, not joined yet)
- [x] LC7 — Megastructures and mountains in the backdrop — DONE ad5b112 (branch `lc/backdrop`, not joined yet)
- [x] LC8 — Glass and metal in place of stone — DONE d9a4ed4 (branch `lc/materials`, not joined yet)
- [x] LC9 — Joined; tests updated in a cloud session and lightened (1,201 unit tests, 9 s here). Verify PASS. E2e on chromium with the graphics card, city-scene, city-load, city-nav, first-screen, city-no-card, seo-assets: 71 pass (one wrong new test corrected); other specs, projects and Lighthouse not run here — DONE (the commit that adds this line)
- [x] LC10 — Films recorded and published (`city-film-2`, `city-film-wide-2`), 30 stills and the mist retaken, docs and build prompt brought up to date in a cloud session — DONE (the commit that adds this line). Owner: review and merge the pull request; then Search Console (ADR-140)

### The site's icon is an H (branch `feat/site-icon`, on top of `feat/dusk-default`, ADR-135)
- [ ] IC1 — The favicon, touch icon and manifest icons show a cream H with a gold square — DONE 402876a. Owner: review and merge after `feat/dusk-default`.

### A film first on weaker computers, a trial (branch `feat/film-first-trial`, ADR-136)
- [ ] FF1 — `?film=trial` on a computer: a wide film of dusk, with the 3D city built and timed behind it — DONE d55b285. Owner: try it on a computer with integrated graphics, then decide on the rest. **Owner's answer (2026-12-31): the film stutters while the 3D city is built.**
- [x] FF2 — The wide films on GitHub, and in Vercel's build, for a preview link to test — DONE f1a3b64
- [ ] FF3 — Weaker computers get the film (day, dusk, night), and the 3D city only when they ask to fly (ADR-137) — DONE c591735. Films published; the owner tried the preview (2026-12-31): smooth. Owner: review and merge the pull request.

### Asking to fly again right after calling it off (branch `fix/second-flight-request`, ADR-132)
- [ ] SL5 — A second request to fly counts at once, while the load that was called off is still stopping — DONE (the commit that adds this line). Merged into `feat/film-first-trial`.

### The city opens at dusk (branch `feat/dusk-default`, ADR-134)
- [ ] DD1 — Dusk is the default for a first visit, and can be saved as the default at `/lab/ui` — DONE 2437153. Owner: review and merge; then choose Dusk at `/lab/ui`, because the Night saved there still wins.

### The city's loading in two parts on computers (branch `claude/relaxed-planck-mswayn`, ADR-132)
- [x] SL1 — Blocks are recorded a few to a frame before they come into view — DONE 3e4269a
- [x] SL2 — The first load builds and warms up only what the scroll route shows — DONE 4897dc2
- [x] SL3 — What only free flight shows is loaded when the visitor asks to fly — DONE a328db0. Owner: time `main` against the branch on a computer with a graphics card; review and merge.
- [x] SL4 — Brought up to `main`: the look-ahead counts in the visitor's seconds, so it is right for the faster way to Contact (ADR-128) — DONE (the merge commit that adds this line). Timed on one computer with a graphics card: 101 to 153 frames a second in flight, against 56 to 95 on `main`; the freezes of about 200 ms remain on both. Not merged: the owner tries it and decides.

### One version of each page, the brand, and sitemap dates (branch `feat/about-and-sitemap`, ADR-131)
- [ ] AS1 — The 8 pages the server draws no longer carry a second, plain version; "code-hvs" beside the name; `lastmod` and `/sitemap.xml` — DONE (the commit that adds this line). Owner asked for the merge (2026-12-29); brought up to `main` with PR #43, and Experience dated 2026-12-29 for its new wording.
- [x] AS2 — Move to `https://code-hvs.com` (branch `feat/new-domain`, ADR-133) — DONE (the commit that adds this line). Owner confirmed the domain and approved the deploy (2026-12-30): PR #49, merged as 36e68c9. Live, and the old address redirects.

### Faster checks, and a protected main (branch `ci/faster-checks`, ADR-130)
- [ ] CI1 — The slow browser tests run in more jobs, Pixel 7 leaves out 69 repeats, Markdown-only PRs skip the browser tests, and one check stands for all — DONE 6180b0a. Owner: review and merge.

### One prompt that builds the site (branch `docs/one-build-prompt`, on top of `feat/faster-contact-flight`, ADR-129)
- [ ] BP1 — `prompts/build-from-scratch.md` replaces the 13 prompts: the whole site and its rules in one file, without personal data: it asks for that first — DONE (the commit that adds this line). Owner: review and merge. Not tried: a whole build from it.

### A faster way to Contact (branch `feat/faster-contact-flight`, ADR-128)
- [ ] FV6 — Skills to Contact takes 11.8 s instead of 23.6, in the live city and in the phones' film — DONE 0dc7917. Owner: review and merge.

### Local visits and made-up addresses stay out of the analytics (branch `claude/sweet-jepsen-162127`, ADR-121)
- [ ] AH1 — `npm run dev` writes no visits to the live database; only real pages are counted, and missing pages still show under Problems — DONE (the merge commit that adds this line). Owner: review and merge.
### A worker shapes the skyline (branch `perf/geometry-worker`, ADR-122)
- [ ] GW1 — Prototype: the skyline is planned and shaped in a Web Worker while the files download; the city shows 1.0 to 1.4 s sooner (emulated), byte for byte the same — DONE 4791bf1. Owner: try it on a real phone; review.

### Where the loading time goes (branch `claude/loving-hopper-26fnac`, ADR-120)
- [ ] LT1 — "What takes time to load" on the lab's Site health side: real visitors' loading stages, phones beside computers — DONE d868799. Owner: review; merge after the night-mode and graphs branch.

### A lighter city for phones (branch `perf/phone-city`, on top of `feat/search-metadata`, ADR-109)
- [ ] PC1 — On phones the city shows after about 18 s instead of 29 (emulated Pixel 7) and runs twice as fast; computers unchanged — DONE 8d4fa5c. Owner: try it on a real phone; review and merge after `feat/search-metadata`.
- [ ] PC2 — On touch devices the opening is over after about 2.5 s instead of 10.7 (branch `perf/short-opening`, on top, ADR-110) — DONE 9bed2b8. Owner: review and merge after PC1.
- [ ] PC3 — On phones one paint for every vehicle: 85 shaders instead of 137, the city after about 14 s instead of 18 (branch `perf/phone-shaders`, on top, ADR-111) — DONE d20ef69. Owner: try it on a real phone; review and merge after PC2.

### Search titles, descriptions and profile data (branch `feat/search-metadata`, on top of `fix/page-structure`, ADR-108)
- [ ] SM1 — Titles and descriptions say what each page holds; ProfilePage and WebSite data — DONE (the commit that adds this line). Owner: review and merge after `fix/page-structure`.

### Each page shows only its own content (branch `fix/page-structure`, ADR-107)
- [ ] PS1 — A page opened by its address no longer carries the home page; Experience and Skills are pages of their own — DONE 4b171a9. Owner: review and merge.

### The home page in Halcyon's own style (branch `feat/halcyon-city`)
- [x] H1 — Design and plan: `docs/superpowers/specs/2026-12-25-halcyon-page-design.md`, `docs/superpowers/plans/2026-12-25-halcyon-page.md` (both approved).
- [x] H2 — Task 1, sign plates and buttons — DONE (the commit that adds this line)
- [x] H3 — Task 2, the arrival — DONE (the commit that adds this line)
- [x] H4 — Task 3, Experience and Skills — DONE (the commit that adds this line)
- [x] H5 — Task 4, the projects plate — DONE (the commit that adds this line)
- [x] H6 — Task 5, the contact form in the window — DONE (the commit that adds this line)
- [x] H7 — Task 6, light, sway and the whole check — DONE (the commit that adds this line)
- [x] H8 — A fresh review of the branch, and its findings — DONE (the commit that adds this line)
- [x] H9 — The detail pages and the menu: design and plan (`docs/superpowers/…/2026-12-25-halcyon-pages*.md`), both approved
- [x] H10 — Task 1, a project's picture brings its own size — DONE (the commit that adds this line)
- [x] H11 — Task 2, the pages' shared look — DONE (the commit that adds this line)
- [x] H12 — Task 3, the menu and the scroll bar — DONE (the commit that adds this line)
- [x] H13 — Task 4, About's map and year — DONE (the commit that adds this line)
- [x] H14 — Task 5, Experience and Skills — DONE (the commit that adds this line)
- [x] H15 — Task 6, the projects and their pages — DONE (the commit that adds this line)
- [x] H16 — Task 7, Contact and the whole check — DONE (the commit that adds this line)
- [x] H17 — Firefox and WebKit, a fresh review, and its findings — DONE (the commit that adds this line).
- [x] H18 — The small points left over from both reviews — DONE (the commit that adds this line).
- [x] H19 — The words on the projects' panels are drawn at every pixel of the screen, like the skills' and the billboard's — DONE (the commit that adds this line).
- [x] H20 — A better place for the contact form: the owner chose the small plate from mockups (ADR-101) — DONE (the commit that adds this line).
- [x] H21 — The contact plate has the GitHub, LinkedIn and résumé links; no flying or photographing on phones (ADR-102: to be worked on later); the local 3D tests are quicker (ADR-103) — DONE (the commit that adds this line).
- [x] H22 — `main` with its one content file merged in; the pages' ADR-100 is now ADR-104, because `main` had used the number. PR 31: merge once its checks pass — DONE (the commit that adds this line).

### One content file (branch `feat/single-content-file`, ADR-100)
- [x] C1 — All content in `src/content/content.yaml`, checked with line numbers — DONE 5948ffa
- [x] C2 — Owner reviews, then merge — DONE (PR 30)
- [ ] C3 — After `feat/halcyon-city` merges: move the home page's and the menu's labels into the file — TODO

### Through the name (branch `feat/through-the-name`, on top of `feat/halcyon-city`)
Plan: `docs/superpowers/plans/2026-12-25-through-the-name.md`. The owner chose brass, with teal as a switch.
- [x] N1 — Fonts and the two accents — DONE (the commit that adds this line)
- [x] N2 — Headlines, and words that act — DONE (the commit that adds this line)
- [x] N3 — What each section says, and where — DONE (the same commit)
- [x] N4 — The opening — DONE (the commit that adds this line)
- [x] N5 — Proof, and a fresh review with its findings — DONE (the commit that adds this line). Verify PASS (922 unit tests); e2e in all five projects 962 passed, 0 failed, 358 skipped; Lighthouse desktop PASS; the four flights as quick as on `feat/halcyon-city` (within 0.4 ms a frame).
  - Not tried: Safari and Firefox on real machines, a real phone (the owner).
  - Left over: six pictures `public/stills/arrival-*.webp` that nothing shows any more.
  - Later, as a second plan: traces and standing words.
- [x] N6 — `main` merged in: the headlines moved to `content.yaml`, and the decision is ADR-105, because `main` had used 104 — DONE (the commit that adds this line). PR 32 now goes into `main`.
- [x] N7 — The first screen comes with the HTML, so a phone reads it at about 1.1 s instead of 4.2 s (ADR-106) — DONE (the commit that adds this line). Verify PASS (934 unit tests); e2e in five projects 1017 passed, 0 failed, 358 skipped; Lighthouse PASS on phone (98 to 100) and desktop. `/experience` and `/skills` still wait for the app.

### Night by default, and two lab graphs (branch `claude/serene-shannon-fepdlz`)
- [ ] G1 — Night is the default for everyone (ADR-112) — DONE (the commit that adds this line)
- [ ] G2 — Visits graph with its own dropdown (ADR-113) — DONE (the commit that adds this line)
- [ ] G3 — Visits by device (ADR-114) — DONE (the commit that adds this line)

### Owner's list, job 6: the default view, day or night (branch `claude/lab-default-theme`, on top of `feat/scroll-feel`, ADR-096)
- [ ] X5 — A dropdown on /lab/ui sets whether the site opens by day or by night — DONE (the commit that adds this line). Owner: run `npm run db:setup`, then review and merge.
- Job 5, the résumé, is on the branch `claude/resume-rebuild`.

### Owner's list, job 2: the About page and the footer strip (on top of job 4, ADR-095)
- [x] X4 — One first screen, a pinned map, a strip at the end of the pages — DONE (the commit that adds this line)

### Owner's list, job 4: scrolling and the matrix button (branch `feat/scroll-feel`, on top of `feat/project-demo`, ADR-094)
- [x] X3 — Small scrolls add up; larger dots — DONE 9fa07a0

### Owner's list, job 3: the Projects section (branch `feat/project-demo`, on top of `fix/experience-section`, ADR-093)
- [ ] X2 — A live demo beside the gallery instead of the list — DONE c5e525d

### Owner's list, job 1: the experience section and the brush (branch `fix/experience-section`, ADR-092)
- [ ] X1 — Short home cards, full roles on About, four bugs — DONE f89920f

### Day by default and the scroll bar (branch `feat/day-default`, ADR-091)
- [ ] D2 — A first visit is by day; the scroll bar follows day and night — DONE 6310655
- [ ] D3 — A start by day loads in two stages, as by night — DONE afd6fd6

### Staged loading (branch `perf/staged-loading`, ADR-090)
- [ ] L1 — The opening view first, the other sections behind it — DONE 4d4d442, merged as PR #22 (00fbba0)

### Experience card chips (branch `fix/role-card-chips`)
- [ ] EXP4 — The home cards' skill chips stretch after a visit to /experience — DONE ffb9a50

### Input lost as a page opens (branch `fix/contact-input`, ADR-088)
- [x] F1 — A page opening must not take the focus from a field already in use — DONE 3e95356
- [ ] F2 — Owner reviews, then merge — TODO

### WebKit e2e on main (branch `fix/webkit-e2e`, ADR-089)
- [x] W1 — Find and fix what fails in the `webkit` and `iphone-14` jobs — DONE e7ce0b8
- [ ] W2 — Owner reviews, then merge; the full WebKit jobs run on main — TODO

### Mid-range graphics cards (branch `perf/mid-gpu`, ADR-087)
- [ ] R1 — Smooth, sharp and quick to open on cards like the RTX 3050 — DONE 3816e8f
- [ ] R2 — Merged as PR #21 (5c64e5b); owner: a friend with an RTX 3050 tries it — TODO

### Site address (branch `fix/site-address`, ADR-086)
- [ ] D1 — Use code-hvs.vercel.app everywhere, set once in profile.json — DONE fa463ee
- [x] D2 — The resume PDF's address — DONE: it lists code-hvs.com, which is the address again (ADR-133)

### Phone tier (branch `feat/phone-tier`, ADR-085)
- [ ] P1 — A `phone` quality tier: no models, photos or lens passes; 2x with edge smoothing; resolution follows the frame rate — DONE 54f5842
- [ ] P2 — On touch devices the page is usable at once over a still of the same view; the 3D fades in; day reflections are made later — DONE 7d87916
- [ ] P3 — Owner tries it on a real phone, then PR and merge — TODO

### Lab analytics, round two (branch `feat/lab-analytics-widgets`, ADR-079)
- [x] A1 — Collect conversions (link kinds), UTM channels, landings, engagement, scroll depth, 404s and script errors; summaries, dashboard figures, rule-based notes, privacy page — DONE 1e7f1f1
- [x] A2 — Glass dashboard: Audience / Site health sides, pointer light and tilt, in-place swap, container-query columns, dev-only `?sample=1` — DONE a107fe2
- [x] A3 — Owner review round 1: Conversions beside Sources, movable cards (`reorder`), hideable sidebar, refresh and CSV export (ADR-080) — DONE 698bd11
- [x] A4 — Owner reviews the branch, then PR and merge — DONE (PR #13, ced3a63; contrast probe fixed in 65d178e)

### Lab glass, lab-wide (branch `feat/lab-glass`, ADR-081)
- [x] G1 — Remove the mock Agents and ML pages; the whole lab on the glass stage; icons, Hours columns, movable profile cards — DONE 998729a
- [x] G2 — Owner reviews the branch, then PR and merge — DONE (PR #14, 5f12ee1)

### Matrix button (branch `feat/matrix-button`, ADR-082)
- [x] M1 — Replace the flap-board buttons (Action, contact send) with the matrix key in the Ferro look — DONE (this commit)
- [x] M1b — Owner review: faster click; a link's press plays 2.5×, page changes after ~0.6–0.8 s — DONE (this commit)
- [x] M1c — Owner review: label unreadable; capitals, five-dot capitals, two-line fit, fuller dots — DONE (this commit)
- [x] M1d — Owner review: bigger, bolder label; cell-coverage dots, letter spacing, glow — DONE (this commit)
- [x] M1e — Owner: copy the reference exactly; Inter 600, 96 px pill, 6 px pitch, original sampling, uniform scaling — DONE (this commit)
- [x] M1f — Owner: dot labels in capitals — DONE (this commit)
- [x] M1g — Owner: smaller key (0.6 scale) and one- or two-word labels — DONE (this commit)
- [x] M1h — Owner: matrix key on the home page only, flap board restored elsewhere; hover rain at reference size — DONE (this commit)
- [x] M1i — Owner: Ferrofluid button back on About and Projects; matrix key stays on the home page — DONE (this commit)
- [x] M1j — Owner: contact form Send is Ferrofluid too; flap board removed — DONE (this commit)
- [x] M1k — Owner: matrix labels in a 5 × 7 dot font, uniform letters — DONE (this commit)
- [x] M1l — Owner: matrix key smaller, label centred, glow strand round the rim — DONE (this commit)
- [x] M1m — Owner: finer dot grid, smaller letters; small letters in the dot font, labels as written — DONE (this commit)
- [x] M1n — Owner: matrix key inverted, white pill and black dots — DONE (this commit)
- [ ] M2 — Owner reviews the branch, then PR and merge — TODO

### Neon-deck UI (branch `feat/neon-deck-ui`, ADR-056…060)
- [x] N1 — Replace the public site's UI with neon-deck; keep addresses, content files, contact sender and lab — DONE (squash commit)
- [x] N2 — Owner reviews the branch, then merge, which deploys — DONE 9c9f819
- [x] N3 — Bring in neon-deck's day/night brush and modelled city (ADR-061) — DONE (branch `feat/neon-deck-sync`)

<!-- Claude copies the current phase's task list here at phase start.
Format: - [ ] T1 — title — STATUS (TODO | IN PROGRESS @ <time> | DONE <hash>) -->
- [x] T1 — CI (GitHub Actions) `.github/workflows/ci.yml`: npm cache → `npm run verify` → Playwright (chromium on PRs, all projects on main; Firefox closes phase 10) → LHCI on the Vercel preview URL; Playwright report artifact on failure; validated by syntax check (`act` unavailable) — DONE 1bd0599
- [x] T2 — Vercel config: `vercel.json` security headers (CSP with every allowance documented, HSTS, nosniff, Permissions-Policy, long cache for hashed assets/models/fonts) + `docs/DEPLOY.md` (repo, env vars, domain + www→apex, DNS records, rollback); `astro build` with the adapter (`vercel` CLI unavailable) — DONE e8b86f9
- [ ] T3 — Deploy (owner's explicit yes; owner OK'd creating private `code-hvs` with `gh`): push, preview deploy, smoke (routes, contact, lab gate, `curl -I` headers) logged here — BLOCKED: deployed to https://code-hvs.vercel.app (owner, 2026-12-08); public smoke passed; lab + contact answer 503 until the env vars reach Production
- [x] T4 — `docs/PORTING.md` (layer table, React/Next, SvelteKit, Vite recipes, component contract table) + `examples/vanilla-port/` that builds — DONE 665b4b4
- [x] T5 — `docs/HANDBOOK.md` owner recipes, each followed once — DONE ad50a7c
- [x] T6 — Final content check: every `TODO(owner)` + email verification as one checklist in "Questions for owner" — DONE 3629a63
- [ ] T7 — Wrap-up: README badges/links, `verify:full`, `CHANGELOG.md`, PROGRESS "PROJECT v1.0 COMPLETE", tags `phase-11-complete` + `v1.0.0` — TODO

<details><summary>Phase 10 board (archived)</summary>

- [x] T1 — Requirements traceability audit: `docs/AUDIT.md`, one row per requirement in Brief §1–§16 + CLAUDE.md §2–§5 (ID, requirement, where, how verified, ✅/⚠️/❌); every ⚠️/❌ → T8a… or backlog with owner OK — DONE d28fec0
- [x] T2 — Accessibility: `@axe-core/playwright` (ADR), axe on every public route + states (menu open, modal open, form errors, AI terminal with flag on); fix serious/critical; manual keyboard / focus-after-transition / route announcements / 200%+400% zoom checklist in AUDIT.md — DONE ea9018e
- [x] T3 — Performance: Lighthouse CI `@lhci/cli` (ADR) on `/`, `/projects`, a project page, `/contact`, mobile + desktop; hit §15; budgets as LHCI assertions; scores table in AUDIT.md — DONE bb7deba
- [x] T4 — Motion & view integrity stress tests (rapid nav 10 clicks/3 s, back/forward spam, resize mid-transition, scroll during loader, reduced-motion change mid-session, tab switch during flyTo, 6x CPU); nothing hidden/offset/duplicated; e2e for the worst cases — DONE 33b3016
- [x] T5 — Cross-browser & devices: Playwright chromium/firefox/webkit + iPhone 14 + Pixel 7; Safari fixes (VT, backdrop-filter, WebGL2, clipboard, 100dvh); no hover-only functionality; suite green on all projects — DONE 1b58c03 (⚠️ Firefox configured, not run: sandbox cannot launch it; owner/CI)
- [x] T6 — SEO & metadata final: unique title/description, canonical, OG image, JSON-LD, sitemap/robots, themed 404 (`notFound` waypoint), favicons + web manifest (HVS, theme-color `#07080B`); checklist in AUDIT.md — DONE eab0b7b
- [x] T7 — Code health: dead code, files > 250 lines, `any` without reason, unhandled promises, missing disposes, stray `console.log`; core lint guard; README; `npm run verify:full` = verify + e2e + LHCI — DONE c68f9da
- [x] T8 — Fix list from T1 (T8a, T8b, …); AUDIT.md all ✅ or deferred with owner OK — DONE (T8a–T8f)
  - [x] T8a — Token hygiene: `Section.astro:114-115` `#000` mask stops → a token; `nav.css:38` `z-index: 1` → a token (ADR if a new token) — DONE 3a741f7
  - [x] T8b — Unit tests for `core/scene/deviceSignals.ts`, `core/motion/scrollDriver.ts`, `core/scene/props/monitorUi.ts` — DONE 38a77da
  - [x] T8c — `Toast.astro`: accept `behaviors` / `behaviorOpts` like every §6 primitive — DONE bfe1df2
  - [x] T8d — Pause the scene loop while the canvas is fully covered (mobile menu open, AI terminal sheet) (Brief §7.5; was parked in the backlog in phase 06, never done) — DONE 7638c63
  - [x] T8e — Rapid navigation loses the last click on iphone-14 (`transitions.spec.ts:33`, ~2–5/15, pre-existing; found by T8d's verify:full) — DONE a9cfc54
  - [x] T8f — Firefox: 2 contrast misses fixed (ADR-051), glide click passes on re-run, lab AI terminal axe crash avoided with two scoped audits (ADR-052) — DONE 8362572, 5d77920

</details>

<details><summary>Phase 09 board (archived)</summary>

- [x] T1 — Auth core `src/core/lab/auth.ts` (Web Crypto, framework-free): `signSession/verifySession` ({iat, exp, scope}; HMAC-SHA256 with `LAB_SECRET`, base64url, constant-time compare, expiry), `signInvite/verifyInvite` ({exp, scope: string[]}), constant-time password check vs `LAB_PASSWORD`; unit: valid / expired / tampered / wrong scope / wrong secret — DONE 3ef7876
- [x] T2 — Middleware gate `src/middleware.ts`: `/lab/**` except `/lab/login` + `/lab/invite` needs a valid `lab_session` (httpOnly, Secure, SameSite=Lax, Path=/lab, ≤ 7 days) else redirect `/lab/login?next=…` (same-site `/lab` path only, no open redirect); every `/lab` response: `X-Robots-Tag: noindex, nofollow`, `Cache-Control: private, no-store`, `Referrer-Policy: no-referrer`; all lab pages `prerender = false`; e2e: unauth → redirect, login → access, tampered → redirect — DONE a19a52d
- [x] T3 — `/lab/login` (HUD password form, POST, rate limit 5 / 15 min / IP via `rateLimit.ts`, generic error), `/lab/invite?token=…` (verify → scoped session cookie → redirect without the token), `/lab/logout`, dev-only CLI `scripts/make-invite.ts --days 7 --scope /lab/projects/foo` (never over HTTP); test: an invite scoped to one route can't open another — DONE 44790a0
- [x] T4 — `/lab` home (lab projects, `/lab/ui`, AI/agent slots, flag panel), `/lab/projects/[slug]` (`visibility: lab`, e.g. `lab-sample`), `src/lab/README.md` + `src/lab/_template/` (Astro page, island, or static build in `<iframe sandbox>` from `public/lab-builds/<name>/`, also gated); `/lab/ui` and `lab-sample` only after login — DONE c7761f1
- [x] T5 — Flags `src/core/flags.ts`: `isEnabled(name)` = `flags.json` + `PUBLIC_FLAG_*` (build) + lab-only runtime override cookie `lab_flags` (honoured only with a valid session); typed names; unit tests; toggling `aiChat` in the lab panel shows the widget for that session only — DONE 84a361c
- [x] T6 — "Ask my portfolio" slot (flag `aiChat`): `src/core/ai/types.ts`, `chatClient.ts` (`send(messages, {signal}) → AsyncIterable<string>`), `MockChatClient` (streams a canned answer with page citations); `AiTerminal.astro` (button or `/`, history, streamed typing, stop/clear, `aria-live`, focus, mobile sheet); flag off → zero JS (dynamic import) — DONE d6adedb
- [x] T7 — `/lab/agents` (animated plan → tool → observation → answer timeline from `src/lab/agents/sample-run.json`, filter + expand) and `/lab/ml` (`src/core/ai/inference.ts` `load(modelUrl)` / `predict(input)`, placeholder lap-time predictor, mock output; ONNX Runtime Web noted, not installed); both gated — DONE 83f5a10
- [x] T8 — `docs/FUTURE_AI.md`: build-time chunker over `src/content/**` → embeddings → vector store options (local JSON, pgvector, Upstash Vector) → `/api/chat` streaming with retrieval + citations → guardrails (scope, rate limit, cost caps) → 20-pair eval set from the resume; agent run recording; ML model loading; each step mapped to `chatClient` / `inference` — DONE 67bace5
- [x] T9 — Lab security review: walk the threat model, verify each mitigation (tests or manual); robots.txt + sitemap exclude `/lab`; no lab content in static `dist/` (grep the lab-sample title); cookie flags; no open redirect; checklist into the exit report — DONE 201a804

</details>

<details><summary>Phase 08 board (archived)</summary>

- [x] T1 — `/projects` index: ghost-Button filter bar (All + categories from data, `aria-pressed`), URL sync `?c=`, FLIP grid (GSAP Flip or `core/motion/flip.ts`), `getPublicProjects()` only; keyboard, deep link, empty state — DONE 192fffb
- [x] T2 — `/projects/[slug]`: paths for public + unlisted (noindex); hero (title, role, period, stack chips, `Stat` metrics) → `Prose.astro` Markdown sections → links → prev/next; Mermaid at build time (ADR); `TODO(owner)` → "details coming soon" (prod) / highlighted (dev); `lab-sample` 404s — DONE 5a057f1
- [x] T3 — `/experience`: full timeline, every bullet, `#lead` `#daq` `#bms`, `#achievements` (trophy glow cards), `#education`; line draws on scroll; hash scroll with nav offset incl. after view transitions; `/experience#bms` deep links land — DONE a3a718c
- [x] T4 — `/skills`: groups + "used in" links via selectors; optional constellation (SVG/2D canvas, toggle, no dep), legend, neighbour highlight; usable without it, keyboard-accessible or AT-hidden with the list as equivalent — DONE eaddcf2
- [x] T5 — Contact core (`src/core/contact/`): zod schema (name 2–80, email, subject enum, message 20–4000, honeypot empty, elapsedMs ≥ 3000); `provider.ts` + `resend.ts` + `console.ts`; `rateLimit.ts` sliding window per IP (ADR: in-memory vs KV); unit tests — DONE e26f0ef
- [x] T6 — `/api/contact` (`prerender = false`; parse, validate, rate-limit, send, typed JSON errors; no secrets in responses/logs; console fallback in dev, 503 + mailto in prod without key) + `/contact` page (FormFields, blur-then-change validation, loading → success/error, aria-live, prefilled mailto on failure, copy email, socials, resume, phone only if `showPhone`); e2e invalid / valid (console) / honeypot — DONE 3734040
- [x] T7 — SEO: `SEO` component (title template, description, canonical, OG/Twitter), build-time OG images per page + project (ADR), JSON-LD `Person` on `/` + `CreativeWork` per project (unit schema check), sitemap without lab — DONE cb12923
- [x] T8 — Detail-page QA: transitions between all detail pages (camera waypoints), back/forward, hash links, all widths, Lighthouse on `/projects/six-layer-ecu` + `/contact` (scores here), no console errors — DONE 98c6bf6

</details>

<details><summary>Phase 07 board (archived)</summary>

- [x] T1 — Hero section (`src/ui/sections/Hero.astro`): SSR h1 (scramble-in after loader), title, §9 value prop, 3 `Stat`s from `getHeadlineStats()`, CTAs (primary+magnetic / hud+glitch), socials, scroll cue, gradient scrim; h1 visible without JS — DONE 49f299d
- [x] T2 — Scroll ↔ camera (`src/core/motion/scrollScene.ts`): ScrollTriggers → `scene.scrubPath(progress)` hero→contact, optional pins, `/` only, killed on navigation; reduced motion / `off` → IntersectionObserver cuts; reversible, no errors leaving mid-scroll — DONE a095c2d
- [x] T3 — Featured projects: pinned horizontal strip ≥ 1024px, vertical stack on mobile; single-link tilt cards with glitch-reveal, summary, 1–2 metrics, tags; "All projects →"; hover/focus → `scene.highlight(sceneProp)` (API + SCENE.md + ADR) — DONE a9a4ea4
- [x] T4 — Experience timeline: 3 `TimelineItem`s (role, org, `formatPeriod` dates, `highlights[0]`), SVG line draws with scroll, nodes pulse; vertical mobile / horizontal desktop; `/experience#anchor` links; reduced motion shows full line — DONE f0f019e
- [x] T5 — Skills: 4 group clusters (software, embedded, data-networking, ai-ml; web-design reached via "All skills →", owner 2026-12-03) of `Tag` chips; hover/focus/tap highlights related cards + props via `getProjectsForSkill`; "All skills →"; keyboard + touch — DONE 5c04f58
- [x] T6 — Contact CTA: large `HudFrame` "Open a channel" → `/contact`; copy-email (clipboard, announced toast, select-text fallback) — DONE 078f6f0
- [x] T7 — Section rhythm & polish: `01 / PROJECTS` eyebrow+title pattern, fluid spacing, reveals; per-section scrim measured for AA over the scene, method in MOTION.md — DONE 6775b74
- [x] T8 — Landing QA: 360/768/1280/1920/2560, scene on/off, reduced motion, slow 3G, Lighthouse on `/` (scores here); e2e scroll → "All projects" → `/projects` with `data-waypoint="projects"` on `<html>` — DONE 7219bc5

</details>

<details><summary>Phase 06 board (archived)</summary>

- [x] T1 — Theme system: `themes/types.ts`, `neonMegacity.ts`, `desertDune.ts` stub (flag `sceneThemeSwitcher`); `setTheme()` tweens; console swap visibly changes mood — DONE d2870b2
- [x] T2 — Sky dome (amber band + stars), singularity (sphere + animated accretion ring + high-tier lensing), exp fog, dust/rain points by tier, additive light cones; low ≥ 45fps estimate, `renderer.info` logged — DONE c6f1ae7
- [x] T3 — Procedural skyline: 3–4 instanced depth layers, emissive window shader (seed/lit ratio/flicker), gothic spires (lathe/extrude), near-building neon trim; skyline ≲ 60 draw calls, logged in commit — DONE 89e1abe
- [x] T4 — Signage (`CanvasTexture`, original text, scrolling/flicker) + 3–5 holographic billboards of featured projects (title + metric, passed as data), scanline/glitch shaders; brand grep clean — DONE 62fa63a
- [x] T5 — Command deck (railings brass/iron, floor light strips) + white sculpted workstation (main + side monitor, keyboard tray, chair), live monitor UIs ≤ 10fps; interactive `workstation` → `/skills` — DONE e9696bd
- [x] T6 — Props 1: EV on hover-pad → `/experience`; LiDAR + point-cloud sweep → `/projects/driverless-perception`; PCB tower → `/projects/six-layer-ecu`; hover effects — DONE 9f88de7
- [x] T7 — Props 2: CAN-frame streams → `/projects/lap-analysis-toolchain`; battery-cell tower → `/experience#bms`; trophy hologram → `/experience#achievements`; singularity → `/lab` or toast; ambient flying vehicles — DONE 93aa058
- [x] T8 — Hover UX (rim glow, HUD tooltip clamped, cursor target, click + Enter) + `SceneA11yMirror.astro` from `props/registry.ts`; Tab reaches every prop link — DONE 1aece0f
- [x] T9 — Waypoint choreography (all 7, text-safe framing desktop + mobile); detail-page dim overlay ~70% + blur on medium/high; screenshots at 1440 + 390 — DONE 3458d56
- [x] T10 — Performance pass: instancing/shared materials/POT textures, `scripts/optimize-assets.ts` + ADR, §15 budgets, frozen matrices; real `scene-fallback.avif` + capture script; per-tier fps/draw-call table — DONE 9c91ee8
- [x] T11 — Scene QA (edge look, rapid nav mid-flyTo, tab hide, resize, context loss, reduced motion, `?quality=`); SCENE.md "add a prop in 5 steps" + "add a theme"; no console errors, no memory growth over 20 navigations — DONE 667fc37

</details>

<details><summary>Phase 05 board (archived)</summary>

- [x] T1 — Public API & types (`api.ts`, `types.ts`) + typed emitter (`src/core/utils/emitter.ts`); types compile; emitter unit test — DONE f31b912
- [x] T2 — Engine (`engine.ts`): WebGL2, sRGB, ACES, setAnimationLoop, delta, ResizeObserver + DPR cap, visibility pause, full dispose; mocked-renderer dispose test; 10× mount/dispose no memory growth — DONE dbf58dd
- [x] T3 — Camera rig (`cameraRig.ts`): yaw ±12°/pitch ±6°, exp damping, ±0.3 parallax, touch drag + drift, gyro (flag), GSAP `flyTo`, CatmullRom `scrubPath`, reduced motion; pure-fn tests — DONE 67db4af
- [x] T4 — Waypoints (`waypoints.ts`) + `routes.ts` route→waypoint map; every §3 route maps (test) — DONE 6930d21
- [x] T5 — Quality tiers (`quality.ts`): detection, 2s FPS probe downgrade, tier config, `off`, `?quality=` + localStorage override; tests — DONE 8959075
- [x] T6 — Asset loader (`loader.ts`): LoadingManager, GLTF + Meshopt/Draco, KTX2 (decoders in `public/`), weighted progress incl. `compileAsync`; feeds the boot ProgressSource — DONE 0530353
- [x] T7 — Interaction (`interaction.ts`): registerInteractive, ≤1 raycast/frame on pointer move, `objectHover` (screen pos) + `objectClick`, cursor callback — DONE 8b8db6c
- [x] T8 — Post-processing (`postfx.ts`) + ADR: selective bloom, vignette, grain, CA (high only), tier toggles; FPS + renderer.info logged — DONE ffd691e
- [x] T9 — UI adapter: `SceneCanvas.astro` canvas + fallback img, lazy import after first paint, waypoint per page-load, click→navigate, hover→HUD tooltip + cursor, context loss fallback; e2e canvas identity; bundle sizes recorded — DONE 42b7b91

</details>

<details><summary>Phase 04 board (archived)</summary>

- [x] T1 — BaseLayout: no-js→js, SEO props, skip link, landmarks, ClientRouter, behavior init/destroy, persisted SceneCanvas/Nav/Cursor/TransitionOverlay/toasts; e2e nav node identity — DONE c4aa31e
- [x] T2 — Route stubs (index, projects, projects/[slug], experience, skills, contact, 404, lab/index) with h1 + content; e2e 200 + h1 — DONE 4636106
- [x] T3 — Nav: HVS stroke monogram, nav.json links, sliding active indicator, hud Contact, resume icon; mobile menu (morph, stagger, focus trap, Esc, scroll lock); hide-on-scroll + glass; keyboard + no CLS — DONE dd4a3a2
- [x] T4 — Footer: socials, resume, credit, reduced-motion indicator, sound toggle, magnetic back-to-top; rel + ↗ on external — DONE e959319
- [x] T5 — Motion presets (`src/core/motion/presets.ts`) + `lenis.ts`; unit tests with GSAP mocked — DONE 848339b
- [x] T6 — Loader + `loaderController.ts` (progress source interface, 1.2–6s, skip, short repeat, no-js none, aria-busy, removed after); e2e — DONE 5898cfb
- [x] T7 — Page transitions (before-preparation / after-swap / page-load), focus h1, aria-live, back/forward reverse, rapid-nav safe; e2e 5 routes — DONE d6ed0fb
- [x] T8 — Custom cursor (`cursor.ts`): ring+dot lerp, states, pointer:fine + no reduced motion only, one rAF — DONE 14426f9
- [x] T9 — Shell hardening at 360/768/1280/1920 + 200% zoom; `docs/MOTION.md`; Lighthouse a11y ≥ 95 — DONE e606fb0

</details>

<details><summary>Phase 03 board (archived)</summary>

- [x] T1 — Schemas: core zod types (`src/core/content/types.ts`) re-used by `src/content.config.ts` (ADR-010); valid/invalid tests — DONE ebc7ace
- [x] T2 — Site data: profile, socials, achievements, education, nav, flags — DONE c398299
- [x] T3 — Experience: 3 role JSON files (lead/daq/bms), verbatim bullets 4/4/3, highlights, skills — DONE 0df5ca7
- [x] T4 — Projects: 5 Markdown files + `lab-sample.md`; TODO(owner) prompts listed — DONE 65c0963
- [x] T5 — Skills: `skills.json` groups with `usedIn[]`; referential-integrity test — DONE 32ab244
- [x] T6 — Selectors (`src/core/content/selectors.ts`) + `src/ui/lib/content.ts` adapter; tests — DONE b944cf0
- [x] T7 — `src/content/README.md` owner guide; dummy-project test then revert — DONE 94c0a08

</details>

<details><summary>Phase 02 board (archived)</summary>

- [x] T1 — Token JSON files (primitive/semantic) + zod schema — DONE 97145da
- [x] T2 — Token build script → tokens.css + tokens.ts; predev/prebuild; unit test — DONE d0f975e
- [x] T3 — Contrast checker script + Vitest; AA table — DONE 6e70cec
- [x] T4 — reset/global/utilities CSS; @fontsource weights; display preload; type sample page — DONE 47d7c83
- [x] T5 — Behavior runtime (types, registry, init/destroy) + reducedMotion; tests — DONE 64948b2
- [x] T6 — Behaviors batch 1: magnetic, ripple, reveal, scramble, glitch; tests — DONE 14631a7
- [x] T7 — Behaviors batch 2: tilt, counter, parallax, cursorLabel, sound; tests — DONE 2a472b8
- [x] T8 — Button, Link, Text, Heading, Icon + behaviorAttrs helper — DONE 2af7eba
- [x] T9 — Section, Container, Card, Tag, Stat, TimelineItem, HudFrame, form fields, Toast(+queue), Tooltip, Modal — DONE f646b6c
- [x] T10 — /lab/ui playground + customization demo + Playwright smoke — DONE 4b28d48

</details>

<details><summary>Phase 01 board (archived)</summary>

- [x] T1 — Scaffold Astro + TypeScript strict (.nvmrc, engines, ADR-002) — DONE b8c893b
- [x] T2 — Directory skeleton per Brief §14 (READMEs, path aliases) — DONE 0e1fead
- [x] T3 — ESLint flat + typescript-eslint + astro + Prettier; core import guard proven — DONE 6abd843
- [x] T4 — Vitest (jsdom) sample test; Playwright smoke test via `test:e2e` — DONE 46d78b2
- [x] T5 — `npm run verify` + format, format:check, typecheck scripts — DONE a41eee5
- [x] T6 — Core deps (three, gsap, lenis, zod, fonts, vercel, sitemap) + astro.config — DONE f87e15d
- [x] T7 — `.env.example`, `.gitignore` for `.env*`, robots.txt disallowing /lab — DONE 5e4c5b0
- [x] T8 — Copy resume to public/, root README.md — DONE c4115ed

</details>

## Session log
<!-- One line per task or session event, newest last.
Format: YYYY-MM-DD HH:MM | phase-NN | T# | DONE/IN PROGRESS/INTERRUPTED/RESUMED | note | <hash> -->
2026-12-02 | phase-01 | — | IN PROGRESS | Preflight done; no git repo yet; task board seeded | —
2026-12-02 22:32 | phase-01 | T1 | DONE | Astro 7.4.14 scaffolded; dev+build OK | b8c893b
2026-12-02 22:33 | phase-01 | T2 | DONE | §14 skeleton + aliases; alias proven in build | 0e1fead
2026-12-02 22:35 | phase-01 | T3 | DONE | ESLint+Prettier; guard fired 7/7 on fixture (removed) (proof in cf1c4f5) | 6abd843
2026-12-02 22:38 | phase-01 | T4 | DONE | Vitest 4/4 pass; Playwright smoke pass | 46d78b2
2026-12-02 22:39 | phase-01 | T5 | DONE | verify passes (check/lint/test/build) | a41eee5
2026-12-02 22:40 | phase-01 | T6 | DONE | core deps + astro.config (static+vercel+sitemap) | f87e15d
2026-12-02 22:40 | phase-01 | T7 | DONE | .env.example + ignore proven; robots.txt | 5e4c5b0
2026-12-02 22:41 | phase-01 | T8 | DONE | resume copied; README written | c4115ed
2026-12-02 22:42 | phase-01 | EXIT | DONE | exit checklist all ✅; tagged phase-01-complete | (this commit)
2026-12-02 22:44 | phase-02 | — | PREFLIGHT | tag phase-01-complete present; tree clean; verify PASS; board seeded | —
2026-12-02 22:45 | phase-02 | T1 | IN PROGRESS | started | —
2026-12-02 22:47 | phase-02 | T1 | DONE | 7 token files + zod schema; 9 tests | 97145da
2026-12-02 22:47 | phase-02 | T2 | IN PROGRESS | started | —
2026-12-02 22:48 | phase-02 | T2 | DONE | tokens.css/ts generated; drift + change tests | d0f975e
2026-12-02 22:48 | phase-02 | T3 | IN PROGRESS | started | —
2026-12-02 22:49 | phase-02 | T3 | DONE | 34 pairs pass AA, min 3.69 (faint/surface-2, large) | 6e70cec
2026-12-02 22:49 | phase-02 | T4 | IN PROGRESS | started | —
2026-12-02 22:50 | phase-02 | T4 | DONE | global styles + fonts; type samples on /lab/ui; fonts load, no console errors | 47d7c83
2026-12-02 22:50 | phase-02 | T5 | IN PROGRESS | started | —
2026-12-02 22:52 | phase-02 | T5 | DONE | runtime + reducedMotion; 9 tests; core lint guard clean | 64948b2
2026-12-02 22:52 | phase-02 | T6 | IN PROGRESS | started | —
2026-12-02 22:55 | phase-02 | T6 | DONE | 5 behaviors; 11 tests incl. listener-leak + ≤3 flashes/s | 14631a7
2026-12-02 22:55 | phase-02 | T7 | IN PROGRESS | started | —
2026-12-02 22:57 | phase-02 | T7 | DONE | 5 behaviors; 16 tests; sound off by default | 2a472b8
2026-12-02 22:57 | phase-02 | T8 | IN PROGRESS | started | —
2026-12-02 23:02 | phase-02 | T8 | DONE | 5 primitives + helpers; JSDoc 3-level headers; 8 new tests | 2af7eba
2026-12-02 23:02 | phase-02 | T9 | IN PROGRESS | started | —
2026-12-02 23:06 | phase-02 | T9 | DONE | 14 components; toast/tooltip/modal tests (66 total) | f646b6c
2026-12-02 23:06 | phase-02 | T10 | IN PROGRESS | started | —
2026-12-02 23:10 | phase-02 | T10 | DONE | /lab/ui; e2e 5/5; 360+1440 OK, no console errors | 4b28d48
2026-12-02 23:11 | phase-02 | EXIT | DONE | exit checklist all ✅; tagged phase-02-complete | (this commit)
2026-12-02 23:14 | phase-03 | — | PREFLIGHT | tag phase-02-complete present; tree clean; verify PASS; resume vs §2 cross-checked; board seeded | —
2026-12-02 23:15 | phase-03 | T1 | IN PROGRESS | owner said go (resume projects only; repos question open) | —
2026-12-02 23:17 | phase-03 | T1 | DONE | core schemas + src/content.config.ts (ADR-010); 10 schema tests | ebc7ace
2026-12-02 23:17 | phase-03 | T2 | IN PROGRESS | started | —
2026-12-02 23:18 | phase-03 | T2 | DONE | 6 site files; values pinned to resume by test | c398299
2026-12-02 23:18 | phase-03 | T3 | IN PROGRESS | started | —
2026-12-02 23:19 | phase-03 | T3 | DONE | 3 roles, bullets 4/4/3 verbatim; metric figures checked against bullets | 0df5ca7
2026-12-02 23:19 | phase-03 | T4 | IN PROGRESS | started | —
2026-12-02 23:20 | phase-03 | T4 | DONE | 5 public featured + lab-sample; TODOs listed in Questions; yaml devDep (ADR-011) | 65c0963
2026-12-02 23:20 | phase-03 | T5 | IN PROGRESS | started | —
2026-12-02 23:21 | phase-03 | T5 | DONE | 5 groups; usedIn only where resume names the skill; integrity test proven on a broken ref | 32ab244
2026-12-02 23:21 | phase-03 | T6 | IN PROGRESS | started | —
2026-12-02 23:23 | phase-03 | T6 | DONE | selectors + adapter; 14 selector tests; adapter proven in temp page build | b944cf0
2026-12-02 23:23 | phase-03 | T7 | IN PROGRESS | started | —
2026-12-02 23:24 | phase-03 | T7 | DONE | owner README; dummy project via README appeared in selectors, then reverted | 94c0a08
2026-12-02 23:26 | phase-03 | EXIT | DONE | exit checklist all ✅; tagged phase-03-complete | (this commit)
2026-12-02 23:30 | phase-04 | — | PREFLIGHT | tag phase-03-complete present; tree clean; verify PASS (109); board seeded | —
2026-12-02 23:30 | phase-04 | T1 | IN PROGRESS | owner said go | —
2026-12-02 23:30 | phase-04 | T1 | DONE | shell + persisted layers; e2e nav identity + landmarks; 7/7 e2e | c4aa31e
2026-12-02 23:30 | phase-04 | T2 | IN PROGRESS | started | —
2026-12-02 23:32 | phase-04 | T2 | DONE | 8 routes + 5 project pages; e2e 15/15 | 4636106
2026-12-02 23:32 | phase-04 | T3 | IN PROGRESS | started | —
2026-12-02 23:38 | phase-04 | T3 | DONE | nav + mobile menu; CLS 0 measured on open; e2e 19/19; 12 unit | dd4a3a2
2026-12-02 23:38 | phase-04 | T4 | IN PROGRESS | started | —
2026-12-02 23:41 | phase-04 | T4 | DONE | footer; e2e 4 new; soundToggle behavior (13 total) | e959319
2026-12-02 23:41 | phase-04 | T5 | IN PROGRESS | started | —
2026-12-02 23:48 | phase-04 | T5 | DONE | presets + lenis + scrollTo; 146 unit, e2e 23/23; ADR-012 | 848339b
2026-12-02 23:48 | phase-04 | T6 | IN PROGRESS | started | —
2026-12-02 23:52 | phase-04 | T6 | DONE | loader; e2e 29/29 incl. reduced-motion + no-JS; 7 unit | 5898cfb
2026-12-02 23:52 | phase-04 | T7 | IN PROGRESS | started | —
2026-12-02 23:56 | phase-04 | T7 | DONE | transitions; rapid 5-route test settles; e2e 33/33; 5 unit | d6ed0fb
2026-12-02 23:56 | phase-04 | T8 | IN PROGRESS | started | —
2026-12-02 23:59 | phase-04 | T8 | DONE | cursor; one rAF proven in unit test; e2e 35/35 | 14426f9
2026-12-02 23:59 | phase-04 | T9 | IN PROGRESS | started | —
2026-12-03 00:11 | phase-04 | T9 | DONE | hardening; LH a11y 100 (/, /projects, /contact) | e606fb0
2026-12-03 00:14 | phase-04 | T9 | FIX | full e2e run refused a spec importing a spec; ROUTES → tests/e2e/routes.ts; prettier; e2e 46/46 | 7d6d00d
2026-12-03 00:16 | phase-04 | EXIT | DONE | CLS spec added (0.0008); exit checklist all ✅; tagged phase-04-complete | (this commit)
2026-12-03 00:42 | phase-05 | — | PREFLIGHT | tag phase-04-complete present; tree clean; verify PASS; board seeded | —
2026-12-03 00:50 | phase-05 | T1 | IN PROGRESS | owner said go | —
2026-12-03 00:45 | phase-05 | T1 | DONE | API + types + emitter; 172 unit | f31b912
2026-12-03 00:45 | phase-05 | T2 | IN PROGRESS | started | —
2026-12-03 00:53 | phase-05 | T2 | DONE | engine + /lab/scene harness; 10× cycle leaked 0g/0t (e2e); 181 unit | dbf58dd
2026-12-03 00:53 | phase-05 | T3 | IN PROGRESS | started | —
2026-12-03 00:56 | phase-05 | T3 | DONE | rig + input + pure math; gyro flag (ADR-013); 23 new tests | 67db4af
2026-12-03 00:57 | phase-05 | T3 | FIX | 67db4af committed with 1 failing test (flags fixture missed gyro); fixed, verify PASS 202 | 8e55889
2026-12-03 00:56 | phase-05 | T4 | IN PROGRESS | started | —
2026-12-03 00:59 | phase-05 | T4 | DONE | waypoints + routes; rig wired; e2e fly ~900ms / reduced <100ms | 6930d21
2026-12-03 00:59 | phase-05 | T5 | IN PROGRESS | started | —
2026-12-03 01:02 | phase-05 | T5 | DONE | tiers + detection + override + probe; 22 new tests | 8959075
2026-12-03 01:02 | phase-05 | T6 | IN PROGRESS | started | —
2026-12-03 01:08 | phase-05 | T6 | DONE | loader + decoders + progress channel; e2e delayed-texture progress OK; boot-bar throttle check moves to T9 | 0530353
2026-12-03 01:08 | phase-05 | T7 | IN PROGRESS | started | —
2026-12-03 01:12 | phase-05 | T7 | DONE | interaction; e2e hover/click logged; 7 unit | 8b8db6c
2026-12-03 01:12 | phase-05 | T8 | IN PROGRESS | started | —
2026-12-03 01:15 | phase-05 | T8 | DONE | postfx (ADR-014); GPU 60fps all tiers; SwiftShader auto-low | ffd691e
2026-12-03 01:15 | phase-05 | T9 | IN PROGRESS | started | —
2026-12-03 01:28 | phase-05 | T9 | DONE | adapter + fallbacks + lazy three (73.1 KB gzip initial); e2e 62/62 | 42b7b91
2026-12-03 01:40 | phase-05 | EXIT | DONE | exit checklist all ✅; SCENE.md; tagged phase-05-complete | (this commit)
2026-12-03 11:20 | phase-06 | — | PREFLIGHT | tag phase-05-complete present; tree clean; verify PASS; refs viewed; board seeded | —
2026-12-03 11:22 | phase-06 | T1 | IN PROGRESS | owner said go | —
2026-12-03 11:28 | phase-06 | T1 | DONE | themes + tween; console swap verified (instant); blend unit-tested; ADR-016 | d2870b2
2026-12-03 11:28 | phase-06 | T2 | IN PROGRESS | started | —
2026-12-03 11:33 | phase-06 | T2 | DONE | world/ (sky, singularity+lensing, fog, particles, cones); low 6 calls/4.9k tris; testScene removed | c6f1ae7
2026-12-03 11:33 | phase-06 | T3 | IN PROGRESS | started | —
2026-12-03 11:39 | phase-06 | T3 | DONE | skyline 256 bldgs, 11 draws; spires, horizon band, haze, street | 89e1abe
2026-12-03 11:39 | phase-06 | T4 | IN PROGRESS | started | —
2026-12-03 11:46 | phase-06 | T4 | DONE | signage atlas (1 draw) + 4 billboards from content; brand grep clean | 62fa63a
2026-12-03 11:46 | phase-06 | T5 | IN PROGRESS | started | —
2026-12-03 11:50 | phase-06 | T5 | DONE | deck + white workstation, live UIs <=10fps; registry.ts; 108 calls high (merge in T10) | e9696bd
2026-12-03 11:50 | phase-06 | T6 | IN PROGRESS | started | —
2026-12-03 11:58 | phase-06 | T6 | DONE | EV, LiDAR cloud, PCB tower props; hover verified in browser | 9f88de7
2026-12-03 11:58 | phase-06 | T7 | IN PROGRESS | started | —
2026-12-03 12:05 | phase-06 | T7 | DONE | CAN streams, battery tower, trophy, singularity click/toast, flyers; draw calls now ~142 high (T10 must merge) | 93aa058
2026-12-03 12:05 | phase-06 | T8 | IN PROGRESS | started | —
2026-12-03 12:44 | phase-06 | — | RESUMED | after /clear; case A (T8 not begun), tree clean, verify PASS | —
2026-12-03 12:57 | phase-06 | T8 | DONE | rim glow, clamped HUD tooltip, Enter, SceneA11yMirror (13 objects); flight clock fix (ADR-017); e2e 64/64 | 1aece0f
2026-12-03 12:57 | phase-06 | T9 | IN PROGRESS | started | —
2026-12-03 13:29 | phase-06 | T9 | DONE | Text-safe framing (framing.ts, Waypoint focus/frame), detail dim overlay; ADR-018 | 3458d56
2026-12-03 13:29 | phase-06 | T10 | IN PROGRESS | started | —
2026-12-03 14:03 | phase-06 | T10 | DONE | mergeStatic (113->62 objects), bloom skips non-depth surfaces, shader/texture warm-up (first frame 387->68 ms GPU), asset gate script, rendered fallback poster, test assets removed; ADR-019; e2e 64/64 | 9c91ee8
2026-12-03 14:03 | phase-06 | T11 | IN PROGRESS | started | —
2026-12-03 14:26 | phase-06 | T11 | DONE | scene-qa.spec (edges, rapid nav mid-flight, hide/show, resize, reduced motion, ?quality=), memory flat over 20 navs (58/24/78), SCENE.md prop/theme guides; no defects found | 667fc37
2026-12-03 14:55 | phase-06 | EXIT | PHASE 06 COMPLETE | harness ready guard fix (c269a67); e2e 72/72 twice; exit report filled; tagged phase-06-complete | c269a67
2026-12-03 18:15 | phase-07 | — | PREFLIGHT | tag phase-06-complete present; tree clean; verify PASS; board seeded | —
2026-12-03 18:25 | phase-07 | T1 | IN PROGRESS | owner said go | —
2026-12-03 18:40 | phase-07 | T1 | DONE | hero; scramble/counter wait for loader (ADR-020); 360px name overflow + scoped-class fixes; footer.spec scrolls up for nav; 313 unit, e2e 75/75 | 49f299d
2026-12-03 18:50 | phase-07 | T2 | IN PROGRESS | owner said go | —
2026-12-03 19:35 | phase-07 | T2 | DONE | scrollScene (hold zones + damped follower, IO cut mode), ScrollTrigger driver, start/kill per page, data-waypoint; section stubs; 329 unit, e2e 79/79 twice; loader short-visit now timed in-page (was flaky under load, no regression: ~930 ms before and after) | a095c2d
2026-12-03 19:40 | phase-07 | T3 | IN PROGRESS | owner said go | —
2026-12-03 20:30 | phase-07 | T3 | DONE | FeaturedProjects (pinned strip ≥64rem, stack below), scene.highlight + sceneHighlight/hscroll behaviors, glitch onReveal (ADR-021); headless check: draw calls +2..4 per lit prop; 340 unit, e2e 82/82 ×4 of 5 runs (one scene-mirror Tab-walk flake, not reproduced in 4 isolated repeats) | a9a4ea4
2026-12-03 20:35 | phase-07 | T4 | IN PROGRESS | owner said go | —
2026-12-03 21:05 | phase-07 | T4 | DONE | ExperienceTimeline + drawLine behavior; checked at 1440 + 390 headless (draw 0 → 0.18 → 1, nodes 100 → 111); Details links named by role (aria-label); 343 unit, e2e 85/85 twice | f0f019e
2026-12-03 21:10 | phase-07 | T5 | IN PROGRESS | owner said go | —
2026-12-03 21:40 | phase-07 | T5 | DONE | SkillsClusters (4 groups, toggle chips light props + featured cards via `related`); Tag `button`; ADR-022; unit 344, e2e 88/88 | 5c04f58
2026-12-03 22:20 | phase-07 | T6 | DONE | ContactCta (HudFrame link, mailto + `copyText` behavior with toast / select fallback); lint layering excepts @core/ui; ADR-023 | 078f6f0
2026-12-03 23:10 | phase-07 | T7 | DONE | Contrast measured over scene + poster (landing-contrast.spec); Section `scrim` prop tuned per section; hero portrait scrim; eyebrow/spacing/reveal pattern already consistent via Section; ADR-024 | 6775b74
2026-12-03 23:59 | phase-07 | T8 | DONE | QA: 2560 in responsive.spec, journey e2e, slow-3G loader cap from navigation start, Inter fallback (CLS 0); Lighthouse mobile 91/100/100/100, desktop 97/100/100/100; ADR-025 | 7219bc5
2026-12-03 23:59 | phase-07 | — | PHASE COMPLETE | Exit report filled; tagged phase-07-complete | —
2026-12-04 00:10 | phase-08 | — | PREFLIGHT | Tree clean at 42ff8d6, phase-07-complete tagged, verify PASS (350 unit); board seeded; awaiting go + Resend answer | —
2026-12-04 00:20 | phase-08 | T1 | IN PROGRESS | Owner: no Resend key/domain yet → build with the console provider, key added later | —
2026-12-04 | phase-08 | T1 | DONE | /projects: filterGrid (Flip, ?c= sync, empty state), ProjectCard shared with landing, ADR-026 | 192fffb
2026-12-04 00:45 | phase-08 | T2 | IN PROGRESS | Started on owner's go | —
2026-12-04 | phase-08 | T2 | DONE | Detail pages: ProjectHero/Prose/Links/Pager, scrim 85 (AA measured), Sätteri plugins for TODO(owner) + Mermaid cache, ADR-027; `npm run diagrams` not run end to end (npx blocked) | 5a057f1
2026-12-04 | phase-08 | T3 | DONE | /experience: RoleTimeline (drawLine), Achievements (trophy glow), Education; core hashScroll (glide after transition, realign on deep link); scrim 90 incl. intro (AA measured); ADR-028 | a3a718c
2026-12-04 | phase-08 | T4 | DONE | /skills: skillGraph (resolved usedIn, 2-column layout), constellation behavior + SVG map (aria-hidden, list equivalent, scene-block), role links text+accent underline (AA), ADR-029. Owner confirmed email (bbd90f2). Note: cls.spec flaked once under full-suite load, then 124/124 | eaddcf2
2026-12-05 | phase-08 | T5 | DONE | core/contact: schema (bot vs invalid), provider seam + chooseProvider, Resend via fetch, console, sliding-window limiter 5/10min; CONTACT_FROM_EMAIL in .env.example; ADR-030 | e26f0ef
2026-12-05 | phase-08 | T6 | DONE | /api/contact (handler: limit → body → parse → send, typed JSON + mailto, astro:env secrets) + /contact (contactForm behavior, ContactForm/ContactChannels, no-JS mailto, scrim 90 AA measured); serve-build.ts replaces astro preview (Vercel adapter), CONTACT_PROVIDER=console for e2e only; scene-canvas budget test reads dist/client; ADR-031 | 3734040
2026-12-05 | phase-08 | T7 | DONE | core/seo (template, canonical, page-metadata list, Person/CreativeWork JSON-LD, OG card tree) + SEO.astro; BaseLayout title = page part (all call sites); /og PNGs via Satori + sharp devDeps; sitemap public-only, canonical URLs; ADR-032 | cb12923
2026-12-05 | phase-08 | T8 | DONE | detail-journey e2e (every detail page by in-page links, back/forward, waypoints, dim, no console errors); fixed Back restoring a clamped scroll (Lenis resize before jumpTo); chunk warning 900 KB; workers 25% (load flakes); Lighthouse ECU m 88/91/90 d 100, contact m 92/92/90 d 98, a11y/BP/SEO 100; ADR-033 | 98c6bf6
2026-12-05 | phase-08 | — | PHASE COMPLETE | Exit report filled; tagged phase-08-complete | —
2026-12-05 | phase-09 | — | PREFLIGHT | Tree clean at 824d119, phase-08-complete tagged, verify PASS (455 unit); board seeded; threat model in the preflight report; found lab-sample title in static dist/client/lab/index.html (pre-gate stub); awaiting go | —
2026-12-05 | phase-09 | T1 | DONE | core/lab/auth.ts: typed HMAC tokens (session ≤ 7d, invite ≤ 30d), subtle.verify before parse, segment-wise /lab scopes, hashed constant-time password check, fail-closed short secrets; 15 unit tests; ADR-034 | 3ef7876
2026-12-05 | phase-09 | T2 | DONE | gate.ts + middleware (scoped sessions, safe next, lab headers, 503 fail closed); lab pages on demand; ADR-035; unit 500, e2e 151/151 | a19a52d
2026-12-05 | phase-09 | T3 | DONE | access.ts (login rate limit + generic errors, invite → scoped session), login/invite/logout routes, make-invite CLI, serve-build multi Set-Cookie; ADR-036; unit 519, e2e 161/161 | 44790a0
2026-12-05 | phase-09 | T4 | DONE | lab home (projects, tools, AI slots, flags, logout), /lab/projects/[slug], gated lab-builds route + LabFrame, src/lab template + /lab/embed; ADR-037; flags table overflow at 360 fixed; unit 537, e2e 167/167 | c7761f1
2026-12-05 | phase-09 | T5 | DONE | core/flags (json < env < lab cookie, sources), ui/lib/flags, middleware lab overrides with verified session only, html data-flags, lab panel toggles + POST /lab/flags; ADR-038; unit 545, e2e 170/170 | 84a361c
2026-12-05 | phase-09 | T6 | DONE | core/ai (ChatClient, mock streaming canned routing reply, controller, linkify, routes from content), AiTerminal (/, Esc, aria-busy log, mobile sheet, persist), mounted only when aiChat on; z.widget token; ADR-039; unit 556, e2e 177/177 | d6adedb
2026-12-05 | phase-09 | T7 | DONE | /lab/agents (schema-checked mock run, timeline, filterGrid by kind + noun opts), /lab/ml (inference contract, mock lap-time predictor), lab home links; ADR-040; unit 563, e2e 181/181 | 83f5a10
2026-12-05 | phase-09 | T8 | DONE | docs/FUTURE_AI.md: chunker/embeddings/store options, /api/chat + citations, guardrails + cost caps, 20-pair eval from content + 5 refusals, agent-run recording, ONNX loading | 67bace5
2026-12-05 | phase-09 | T9 | DONE | security review: threat model walked (tests + manual probe matrix), no lab content in static output/sitemap/robots, casing variants → 404 (isLabPathVariant); ADR-041; unit 564, e2e 182/182 | 201a804
2026-12-05 | phase-10 | T1 | DONE | AUDIT.md: 131 brief + 28 rule rows; open items mapped to T2–T7, new T8a–T8c, gallery → backlog (owner OK), PORTING → phase 11 | d28fec0
2026-12-05 | phase-10 | — | NOTE | owner: project gallery → backlog; audit correction: covered-canvas pause missing → T8d | —
2026-12-06 | phase-10 | T2 | DONE | @axe-core/playwright (ADR-042): a11y.spec 9 routes + 6 states, 0 violations; 400% reflow in responsive.spec; fixed faint 14px menu indices + transition HUD caption → muted; manual keyboard checklist in AUDIT (real SR pass not run) | ea9018e
2026-12-06 | phase-10 | T3 | DONE | @lhci/cli (ADR-043): mobile+desktop × 4 URLs, §15 floors asserted; mobile `/` 81 → 88 via chunked world build (runChunked); off tier no longer fetches three.js; scores in AUDIT | bb7deba
2026-12-06 | phase-10 | T4 | DONE | stress.spec + expectIntact (9 cases, 45/45 at repeat 5); found + fixed: nav clicks lost while Chrome shows the VT snapshot (replayed onto persisted shell), VT DOM-update TimeoutError surfacing as page error (ADR-044) | 33b3016
2026-12-06 | phase-10 | T5 | DONE | 5 Playwright projects (ADR-045); webkit/iphone-14/pixel-7 green with reasoned skips; fixed: scramble hover-then-click lost in WebKit (Text node replaced), #hash glide 24 px short (reveal transform measured), minifier stripping -webkit- prefixes (cssTarget), mirror 100dvh; no-VT-API fallback e2e. Firefox not run (sandbox) | 1b58c03
2026-12-06 | phase-10 | T6 | DONE | HVS monogram icons + manifest + theme-color from tokens (ADR-046), replacing Astro's starter-logo favicons; fixed: 404 canonical → /404 (noindex pages now name none), /projects/<typo> 404 on the projects waypoint (pages declare waypoint); robots final; seo-assets.spec; LHCI pass | eab0b7b
2026-12-06 | phase-10 | T7 | DONE | type-aware promise lint + no-console; 7 files split under ~250; 3 dead exports removed; Prettier in verify; verify:full (1 e2e retry, ADR-047) green on 4 projects + LHCI; transition watchdog now bounds enter(); load-flake specs hardened (parked-pointer contrast, menu reopen) | c68f9da
2026-12-06 | phase-10 | T8a | DONE | --z-local-* tokens replace every literal z-index in src/ui (7 components, ADR-048); Section mask stops → var(--color-bg); AUDIT C3.6 ✅ (CLAUDE 27/1/0); verify + nav/contrast/CLS/axe e2e green | 3a741f7
2026-12-06 | phase-10 | T8b | DONE | 15 unit tests: deviceSignals (probe, signals, override with blocked storage), scrollDriver (trigger + refresh lifecycle), monitorUi (CAN log, drawing); AUDIT C5.4 ✅ (CLAUDE 28/0/0); verify 596 tests | 38a77da
2026-12-06 | phase-10 | T8c | DONE | Toast passes behaviors/behaviorOpts to its region; primitives.test guards every §6 primitive (first Astro-container render tests); AUDIT B6.5 ✅ (Brief 126/3/2); verify 599 tests | bfe1df2
2026-12-06 | phase-10 | T8d | DONE | coverWatch pauses the engine while an opaque [data-scene-cover] hides the canvas (menu, AI sheet now opaque; ADR-049); measured against the canvas box (Chromium gutter); unit + draw-count e2e on 4 projects; verify:full otherwise green: transitions.spec:33 fails on iphone-14 (also 2/15 without T8d) → new T8e | 7638c63
2026-12-06 | phase-10 | T8e | DONE | 3 WebKit lost-click cases around view transitions found with page logs + trace timings (split press, document listeners skipped after swap, release after end); viewTransitionInput tracks presses, listens on window (ADR-050); rapid-nav 60/60 on 4 projects; stress back/forward test pads history; verify:full green (5 load flakes passed on retry) | a9cfc54
2026-12-06 | phase-10 | exit | NOT COMPLETE | exit checklist run: verify:full green on 4 projects + LHCI; owner's Firefox run 211 passed / 4 failed / 2 skipped → T8f; no tag | —
2026-12-06 | phase-10 | T8f | IN PROGRESS | part 1: contrast probe freezes transitions ("Details →" was a mid-fade artifact); hero scrim solid to the copy column end + stat labels --color-text (ADR-051), hero margin 1.62/1.38; zz-debug-firefox.spec (DEBUG_T8F=1) for the owner: glide click path + axe split; verify PASS | 8362572
2026-12-06 | phase-10 | T8f | DONE | owner's Firefox re-run 214/1 (contrast + glide pass); axe crash isolated in 4 owner-run rounds to whole-page axe after a terminal answer; a11y.spec audits /lab closed + answered panel scoped (ADR-052, owner chose workaround); diagnostic spec removed; AUDIT Brief 127/2/2; verify PASS | 5d77920
2026-12-06 | phase-10 | exit | NOT COMPLETE | re-run: verify:full green alone on 4 projects (740/0/0) + LHCI; first attempt spoiled by a concurrent Firefox run (shared dist/ and port); Firefox confirmation deferred to phase 11 CI (owner OK); no tag | —
2026-12-07 | phase-11 | — | IN PROGRESS | preflight: verify PASS, no remote, no act/vercel CLI; owner: private repo `code-hvs` (Claude may create it), DNS provider not chosen, Resend key ready; owner said go | —
2026-12-07 | phase-11 | T1 | IN PROGRESS | started | —
2026-12-07 | phase-11 | T1 | DONE | ci.yml: verify; e2e chromium on PRs / 5 projects on main; LHCI on Vercel preview deployment_status (lighthouserc remote mode, skips is-crawlable, bypass header); HTML report artifact on failure; syntax check = ciWorkflow.test.ts (act unavailable); ADR-053; verify PASS | 1bd0599
2026-12-07 | phase-11 | T2 | IN PROGRESS | started | —
2026-12-07 | phase-11 | T2 | DONE | vercel.json headers (hash-based CSP, HSTS 2y no preload, nosniff, XFO, COOP, Permissions-Policy, Referrer-Policy outside /lab, 1-day cache for models/textures); scripts/security-headers.ts copies them into the Build Output + fails on unhashed inline scripts; CSP caught zod JIT probe, inlined small scripts, inline onsubmit, duplicate headers in serve-build: all fixed; security-headers.spec; DEPLOY.md; .env.example flag name fixed (PUBLIC_FLAG_AI_CHAT); ADR-054; verify PASS, e2e 4 projects green | e8b86f9
2026-12-07 | phase-11 | T3 | BLOCKED | waiting on the owner's explicit yes to create the repo + push, and the Vercel import | —
2026-12-07 | phase-11 | T3 | IN PROGRESS | owner said yes: history scanned for secrets (none), `gh repo create code-hvs --private --source . --push` + tags; first CI run 47768714182 started; waiting on the Vercel import | —
2026-12-07 | phase-11 | T1 | FOLLOW-UP | first CI run 47768714182 red (~190 runner-min): verify ✅; Firefox: WebGL2 unavailable in headless Linux (all scene specs) + job hit the 60-min timeout; chromium/webkit/iphone-14/pixel-7: timing failures on 2-vCPU private-repo runners (loader > 7 s, reveals not settled in 10 s, mount×10 > 150 s, contrast measured mid-fade). CI scope/cost question to the owner; nothing pushed since | —
2026-12-08 | phase-11 | T1 | FOLLOW-UP | owner chose: make the repo public (unlimited minutes, 4-vCPU runners; lab content + project TODOs now public, owner accepted). Firefox `webgl.force-enabled`; e2e job timeout 120 min; actions v5 (Node 24); verify PASS; pushed | —
2026-12-08 | phase-11 | T4 | IN PROGRESS | started while T3 waits on the owner; CI run 48001710455 in progress | —
2026-12-08 | phase-11 | T4 | DONE | PORTING.md (layer table, runtime contract, Next/SvelteKit/Vite recipes with code, component contract table; API names checked against core); examples/vanilla-port builds with plain Vite (`npm run example:build`, in verify) and ran in the browser: scene ready + waypoint flight, magnetic/ripple attached; vite declared as devDependency (ADR-055); verify PASS | 665b4b4
2026-12-08 | phase-11 | T5 | IN PROGRESS | started | —
2026-12-08 | phase-11 | T5 | DONE | HANDBOOK.md: 14 recipes, each followed once on a scratch copy and reverted (new/hidden/featured project, job, skill, motion token, one-button tokens, behavior, theme, flag, lab project + scoped invite checked against the local build, dev server, resume path, CI triage); 3D prop recipe points at SCENE.md (built that way in phase 06, not re-run). Found: content tests pin resume facts (documented which to update), hiding a project needs its slug out of skills usedIn, Git Bash rewrites /lab paths (MSYS_NO_PATHCONV); verify PASS | ad50a7c
2026-12-08 | phase-11 | T6 | IN PROGRESS | started | —
2026-12-08 | phase-11 | T6 | DONE | git grep TODO(owner): 24 lines in 5 project files (none elsewhere in content); email already verified; Questions for owner rewritten as one checklist (deploy, privacy: the phone number in profile.json is public since the repo went public, content, resume wording, repos, Firefox) | 3629a63
2026-12-08 | phase-11 | T3 | SMOKE | https://code-hvs.vercel.app (owner's deploy): 7 routes + /resume.pdf, sitemap, robots 200; unknown path and /projects/lab-sample 404; headers present exactly once (CSP, HSTS, nosniff, XFO, COOP, Permissions-Policy, Referrer-Policy) so Vercel applies vercel.json + config.json without duplicates; /_astro immutable 1y, /models 1d+swr; contact API validates (422 + mailto, no mail sent); browser: scene ready, client nav, 0 CSP violations, 0 console errors. Open: /lab answers 503 'Lab unavailable' (LAB_SECRET missing or < 32 chars in this deployment); real contact send not tried (owner's OK needed); no GitHub deployment events seen, so the CI lhci job can't trigger yet | —
2026-12-08 | phase-11 | T3 | SMOKE | owner OK'd one real contact send: /api/contact answered 503 `unavailable` (no RESEND_API_KEY + CONTACT_TO_EMAIL in this deployment, or Resend down); nothing sent. With the lab's 503 this points at env vars not reaching the deployment (scope or no redeploy) | —
2026-12-08 | phase-11 | T1 | FOLLOW-UP | run 48001710455 (public runners): pixel-7 green; chromium 1 (mount×10 > 150 s), webkit 2, iphone-14 4 failures. Fixed: toned Tags tint an opaque surface (Honors tag 3.3:1 on WebKit/Linux), CI headroom for mount×10, click storm, CLS (609e45f). Open: WebKit/Linux-only `landing` strip focus (iphone-14) and reveal after scrolling during the loader (stress:166); need the CI traces | 609e45f
2026-12-08 | phase-11 | T1 | FOLLOW-UP | run 3 (9ec37f6): Firefox 28 → 1 failure after installing Mesa (probe: WebGL2 in every launch setup); webkit/iphone-14 contrast + Firefox AI-terminal crash left | 9ec37f6
2026-12-08 | phase-11 | T1 | FOLLOW-UP | Firefox crash bisected locally to axe-then-type, test reloads between passes; contrast probe waits two frames, then for reveals to settle; CLS loader wait has CI headroom | bcba7b3, a03bfa2
2026-12-08 | phase-10 | EXIT | PHASE 10 COMPLETE | CI run 48022726554 green on chromium, firefox, webkit, iphone-14, pixel-7; exit report closed; tagged phase-10-complete | a03bfa2
2026-12-15 | neon-deck-ui | N1 | DONE | public site is the neon-deck city (ADR-056…060); not pushed; Lighthouse and a live contact send not checked | (squash commit)
2026-12-16 | neon-deck-ui | N2 | IN PROGRESS | PR #1: e2e (chromium) timed out on GitHub (city ready at 98 s, limit 90 s); limit raised to 180 s | (this commit)
2026-12-16 | neon-deck-ui | N2 | IN PROGRESS | no graphics card → still picture (owner's yes; ADR-060); CI green at 903a9fe before this | (this commit)
2026-12-16 | neon-deck-ui | N2 | IN PROGRESS | CI at 324fefd: the camera flight (36 frames, about 5 s each on the runner) outran its 90 s; the e2e test now uses reduced motion, the flight step is unit-tested (`flyStep`) | (this commit)
2026-12-17 | neon-deck-sync | N3 | DONE | brush and models merged; flat view overflow found by e2e and fixed; owner's fix list triaged and answered | (this commit)
2026-12-17 | neon-deck-sync | N3 | DONE | owner confirmed the model licences; the four models are committed | (this commit)
2026-12-17 | fix-list | 4, 12, 14, 9, 7a | DONE | quick fixes; menu on every page (ADR-062) | 41a9d9c, de99218, 3297925 and later on `feat/quick-fixes`
2026-12-17 | fix-list | 15 | DONE | wording no longer narrows to one field (ADR-063) | on `feat/wording`
2026-12-17 | fix-list | 1, 3, 8, 2, 11, 7b | DONE | buttons, home card, dragging, menu spine, tower, mast; map restored | 33bdee4 90773e0 daeaa61 21aadb9 fb4dc3a fb23398 c8fa698
2026-12-17 14:10 | fix list | 13 | DONE | Projects page: curved wall of screens, fields, grid; open project with pinned facts (ADR-071). Mockup approved by the owner first | see git log
2026-12-17 | fix list | 6 | DONE | one private file, one module that reads it; phone number out of the current files (ADR-072) | see git log
2026-12-17 18:00 | perf | first visit | DONE | Cold start 30 to 36 s → under 4 s, warm 10 to 18 s → under 3 s: shader programs built side by side, 249 → 95, same picture (ADR-073). Branch `perf/first-visit-speed`, not pushed | see git log
2026-12-18 | fix list | 5a | DONE | lab login: user ID and password hash, Google for the owner's address only (ADR-074) | see git log
2026-12-18 | fix list | 5b | DONE | lab analytics: own collector, Neon store, weekly/monthly rollup, return-visit notice, /privacy, /lab/analytics with heat map (ADR-075); owner adds Neon + CRON_SECRET (DEPLOY.md §9) | see git log
2026-12-18 | fix list | 5c | DONE | lab profiles: GitHub + LeetCode readers, by-hand profiles, daily snapshots in the Neon database, /lab/profiles with add/edit/remove/enter/update now (ADR-076); appears once the database from 5b is set up | see git log
2026-12-18 | fix list | 10 | DONE | daily hours: /lab/hours (day form, last 14 days, kinds), hour tables in the Neon database, public cached /api/activity, About chart merges it live and falls back to GitHub (ADR-077); owner runs `npm run db:sql` in Neon's SQL Editor | see git log
2026-12-18 | fix list | 5a/5b/5c + lab redesign | DONE | lab on a left-menu shell with a dot-chart kit; analytics rebuilt (ranges, daily figures, least visited, retention, time per page, LCP/INP/CLS by region and page from the own collector); sign-in method in the menu, guests see none; Stack Overflow, Codeforces and dev.to readers (ADR-078); merged as PR #12 (0bdeebb)
2026-12-19 | fix list | all | DONE | every fix-list item ticked and merged to main; PROGRESS current state refreshed; remaining: owner setup (Vercel, Neon), T3, T7
2026-12-20 | lab analytics | A1, A2 | DONE | owner asked for a clearer analytics page from a priority list; added conversions, channels (UTM), landings, engagement, scroll depth, errors and a two-sided glass dashboard (ADR-079); verify PASS (860 unit); e2e analytics, lab-analytics, a11y on chromium pass | 1e7f1f1, a107fe2
2026-12-20 | lab analytics | A3 | DONE | owner review: Conversions beside Sources, movable cards (reorder, cookie, server-rendered), hideable sidebar, refresh + CSV export (ADR-080); verify PASS (869 unit); e2e lab-home, lab-analytics, analytics, a11y on chromium pass | 698bd11
2026-12-20 | lab glass | G1 | DONE | owner asked for the rest of the lab to match analytics and for Agents/ML to go; glass stage lab-wide, mock Agents and ML removed, icons, Hours columns, movable profile cards (ADR-081); verify PASS (861 unit); e2e lab, a11y, routes on chromium pass | 998729a
2026-12-18 | fix list | 5a/5b/5c + lab redesign | DONE | lab on a left-menu shell with a dot-chart kit; analytics rebuilt (ranges, daily figures, least visited, retention, time per page, LCP/INP/CLS by region and page from the own collector); sign-in method in the menu, guests see none; Stack Overflow, Codeforces and dev.to readers (ADR-078); branch feat/lab-redesign
2026-12-21 12:20 | city | M1 | DONE | matrix key replaces flap boards; verify PASS (836 unit), city-nav e2e chromium 11/11 | (this commit)
2026-12-21 12:40 | city | M1b | DONE | faster link press (RATE 2.5, HOLD 0.12); verify PASS (836 unit) | (this commit)
2026-12-21 12:35 | city | M1c | DONE | legible dot label (capitals, two lines, 72px key); verify PASS (837 unit) | (this commit)
2026-12-21 12:50 | city | M1d | DONE | bigger, bolder dot label; verify PASS (837 unit) | (this commit)
2026-12-21 13:05 | city | M1e | DONE | key copied exactly from the reference (Inter added, ADR-082); verify PASS | (this commit)
2026-12-21 13:15 | city | M1f | DONE | dot labels in capitals; verify PASS | (this commit)
2026-12-21 13:25 | city | M1g | DONE | key scaled 0.6, short labels; verify PASS, city-nav + contact e2e chromium 19/19 | (this commit)
2026-12-21 13:45 | city | M1h | DONE | matrix key home-only, flaps restored elsewhere, rain at reference size | (this commit)
2026-12-21 14:05 | city | M1i | DONE | Ferrofluid restored off the home page; verify PASS; city-nav+contact e2e pass; contrast e2e fails 9-10/20 with or without this change (text over the scene, dev server reused) | (this commit)
2026-12-21 14:20 | city | M1j | DONE | Ferrofluid Send on the contact form; verify PASS (837 unit); city-nav + contact e2e chromium 19/19 | (this commit)
2026-12-21 14:40 | city | M1k | DONE | matrix key labels in a 5x7 dot font; verify PASS; city-nav e2e chromium | (this commit)
2026-12-21 15:00 | city | M1l | DONE | key 72px drawn at 0.55, label centred, rim strand; verify PASS; city-nav e2e | (this commit)
2026-12-21 15:20 | city | M1m | DONE | 4px dot grid, lowercase dot letters; verify PASS; city-nav e2e | (this commit)
2026-12-21 15:40 | city | M1n | DONE | INK palette (white key, black dots); verify PASS; city-nav e2e | (this commit)
2026-12-21 16:30 | city | MOB1 | DONE | mobile home: 55vh scroll unit + snap stops at section anchors, two-line brand name, contact card fits 390x780 (inner scroll at 360x640); verify PASS (870 tests) | aa9dc06
2026-12-21 21:45 | city | EXP1 | DONE | home Experience card: roles only on a lit rail, figures board + awards/education removed, Role.tags; ADR-083; verify PASS (871); city-nav e2e chromium + pixel-7 | 9586a42
2026-12-21 22:10 | city | EXP2 | DONE | Experience billboard: figures removed, roles on a rail; verify PASS (871) | a713f4c
2026-12-22 12:36 | city | EXP3 | DONE | Experience as horizontal cards on the rail, sideways swipe on phones; `experienceCard` in city.json switches back to the timeline card; ADR-084; verify PASS (871); e2e city-nav, responsive, a11y, contrast, smoke on chromium + pixel-7 (126 passed, 2 skipped) | 8dec7b7
2026-12-22 13:20 | city | P1, P2 | DONE | phone tier (ADR-085): emulated Pixel 7 at 4x slower CPU, 10 Mbps: usable at 2.0 s (was 14.5 s), city at 8.5 s, 1.85 MB (was 7.3), 2x with MSAA (was 1.25x); verify PASS (879); e2e city-scene (6), and city-nav, responsive, contrast, a11y, smoke, projects, contact on chromium + pixel-7 (151 passed, 3 skipped); no real phone, Firefox or WebKit run; next: P3, the owner tries it on a phone | 54f5842, 7d87916
2026-12-22 14:20 | seo | D1 | DONE | address is code-hvs.vercel.app everywhere, from `domain` in profile.json (ADR-086); robots.txt is a route; verify PASS (879); e2e seo, seo-assets, security-headers, contact, smoke on chromium pass | fa463ee
2026-12-22 | perf/mid-gpu | R1 | DONE | Mid-range cards: governor, lighter medium, early page (ADR-087) | 3816e8f
2026-12-22 | fix/role-card-chips | EXP4 | DONE | Two components shared the class `roles`; the home cards are `role-cards` now | ffb9a50
2026-12-22 | perf/staged-loading | L1 | DONE | City built in two stages (ADR-090); verify PASS (892); e2e chromium + pixel-7 353 passed, 3 skipped; next: owner decides on push and PR | 4d4d442
2026-12-22 14:45 | e2e | W1 | DONE | WebKit e2e (ADR-089): string beacon, sized key canvas, wall eases in real time; verify PASS (879); analytics, projects, responsive specs: iphone-14 x3, chromium, firefox, pixel-7 pass; webkit x3 59 passed, 1 keyboard-focus failure that passes 8/8 with one worker; Windows only, unexplained: contact.spec focus/fill failures with parallel WebKit workers, also on untouched main | e7ce0b8
2026-12-22 15:30 | city | F1 | DONE | a page that opens no longer takes the focus from a field in use (ADR-088); verify PASS (879); contact webkit x6 54/54; contact + projects iphone-14 x3, chromium (also city-nav, a11y, smoke), firefox, pixel-7 (also city-nav) pass; projects.spec:7 still fails at times on webkit until ADR-089's wall fix (PR #19) is in | 3e95356
2026-12-22 | feat/day-default | D2 | DONE | Day by default, scroll bar by day and night (ADR-091); verify PASS (892); e2e chromium + pixel-7 pass, 3 skipped (the browser-bar colour test updated and re-run); next: owner decides on push and PR | 6310655
2026-12-22 | feat/day-default | D3 | DONE | Day starts in two stages (ADR-091); verify PASS (892); e2e chromium + pixel-7 pass, 3 skipped; next: owner decides on push and PR | afd6fd6
2026-12-22 | fix/experience-section | X1 | DONE | Owner's list, job 1 (ADR-092); verify PASS (895); e2e chromium + pixel-7 pass; next: job 2, the About page | f89920f
2026-12-22 | feat/project-demo | X2 | DONE | Owner's list, job 3 (ADR-093); verify PASS (902); e2e chromium + pixel-7: 365 passed, 5 skipped; next: job 4, scrolling and the matrix button | c5e525d
2026-12-23 | feat/scroll-feel | X3 | DONE | Owner's list, job 4 (ADR-094); verify PASS (912); e2e chromium + pixel-7: 366 passed, 6 skipped; one simulated touchpad swipe in 10 still changed section; not tried on a real touchpad or phone | 9fa07a0
2026-12-23 | feat/scroll-feel | X4 | DONE | Owner's list, job 2 and the footer strip (ADR-095); verify PASS (912); e2e chromium + pixel-7: 373 passed, 1 failed (a new test, under the consent bar; fixed, its file rerun: passed); next: job 5 (résumé source file) and job 6 (lab dropdown), both waiting for the owner | this commit
2026-12-23 | feat/scroll-feel | X3 | FIX | CI's e2e failed on the new wheel test: the runner needed up to 23 s to apply the turns; the test now waits for them and measures in sections, not px; still fails with the count broken on purpose; the scrolling itself is unchanged | this commit
2026-12-23 | claude/lab-default-theme | X5 | DONE | Owner's list, job 6 (ADR-096); verify PASS (926); e2e chromium + pixel-7: 390 passed, 6 skipped; owner: `npm run db:setup` | this commit
2026-12-25 12:30 | phase-11 | — | DONE | Branch `feat/halcyon-city` (ADR-097, not merged): the Halcyon city in place of the neon-deck one, a trial the owner asked for. Verify PASS; e2e on chromium passes, the other browsers in the commit message. A real phone was not tried | see branch
2026-12-25 14:40 | phase-11 | — | DONE | Branch `feat/halcyon-city` (ADR-098, not merged): the rest of Halcyon's page: free flight, photo mode, dusk, the way in through the clouds, skill categories, sensors, idle controls, the section in the address, a still per section. Verify PASS (897 unit tests); e2e in the commit message. A real phone and a gamepad were not tried | see branch
2026-12-25 | feat/single-content-file | C1 | DONE | One content file (ADR-100); verify PASS (938); public build compared with main's, same words on every page; e2e chromium, 12 content-related specs: 93 passed; scene specs and other browsers not run | 5948ffa
2026-12-26 | fix/page-structure | PS1 | DONE | A page opened by its address no longer carries the home page, and is the main landmark; Experience and Skills show only their part (ADR-107); verify PASS (934); e2e chromium + pixel-7 all, webkit/firefox/iphone-14 the specs it touches | 4b171a9
2026-12-26 | feat/search-metadata | SM1 | DONE | Specific titles and descriptions, ProfilePage and WebSite data, a fuller Person (ADR-108); verify PASS (948) | this commit
2026-12-26 00:40 | phase-11 | N1–N5 | DONE | Branch `feat/through-the-name` (ADR-105, on `feat/halcyon-city`, not pushed): the opening through the name, large headlines, brass with teal as a switch. Verify PASS; e2e in five projects 962 passed; Lighthouse desktop PASS, phone misses LCP as Halcyon does. | the commit that adds this line
2026-12-26 | phase-11 | PC1 | DONE | phones build a smaller city: 29 s to 18 s, 7.5 to 15 fps (emulated) | 8d4fa5c
2026-12-26 | phase-11 | PC2 | DONE | the opening on touch devices: 10.7 s to 2.5 s (emulated) | 9bed2b8
2026-12-26 | phase-11 | PC3 | DONE | fewer shaders on phones: 18 s to 14 s, 15 to 30 fps (emulated) | d20ef69
2026-12-26 | phase-11 | fix | DONE | the About page's sign test no longer races the map, whose hidden card is a sign too; test only (branch `fix/about-sign-test`) | this commit
2026-12-26 | claude/serene-shannon-fepdlz | G1–G3 | DONE | Night by default (ADR-112), visits graph with its own periods (ADR-113), visits by device (ADR-114), on main with PRs 33 and 34. Verify PASS (983 unit tests); e2e on chromium and pixel-7 pass without the 3D file; Firefox, WebKit and Lighthouse not run. Next: the owner reviews the PR, and switches a Day default saved at /lab/ui to Night | the three commits of the PR
2026-12-26 | claude/serene-shannon-fepdlz | G4 | DONE | The 3D city tests get 10 minutes, as the wheel's has: on a slow GitHub runner two were cut off at 6 while still at work, on main too. Verify PASS (983) | this commit
2026-12-26 | phase-11 | LT1 | DONE | Loading stages of the 3D city for real visitors, in the lab (ADR-120) | d868799
2026-12-26 | phase-11 | GW1 | DONE | A worker shapes the skyline while the files download (ADR-122, prototype). Verify PASS (1016 unit tests); e2e city-scene, city-load and first-screen on chromium and pixel-7: 84 passed, 6 skipped; other projects and Lighthouse not run | 4791bf1
2026-12-26 | phase-11 | fix | DONE | the time of day is remembered when it is chosen, not once the switch rests (up to 4 s in Safari); found by the Safari run on main (branch `fix/remember-time-of-day`) | this commit
2026-12-26 | phase-11 | AH1 | DONE | The dev server writes no analytics unless ANALYTICS_IN_DEV=1; only real pages are counted and listed; missing pages are still reported (ADR-121). Written 2026-12-18 on `claude/sweet-jepsen-162127`, brought up to main now. | the merge commit that adds this line
2026-12-27 20:58 | phase-11 | SL1 | DONE | Blocks are recorded ahead of the camera, a few to a frame, in pieces of at most 32 meshes; a recording refreshes one object of each shader (ADR-132) | 3e4269a, f8a8b70
2026-12-27 20:58 | phase-11 | SL3 | DONE | Free flight and the camera load the walls, the gates, the edge and their shaders when first asked for, behind a panel that can be called off (ADR-132) | a328db0, b860c44
2026-12-27 20:58 | phase-11 | SL2 | DONE | The first load builds 100 of 444 sectors in detail; the rest joins SL3's load. Same picture on the route; no frame rate measured, there was no graphics card (ADR-132) | 4897dc2
2026-12-28 | phase-11 | FV1 | DONE | Branch `feat/phone-city-video`: the skills tree fits a phone (ADR-124); a film of the city on phones, to try on a real one (ADR-123, prototype). Verify's parts PASS (1035 unit tests); e2e city-scene, city-load, city-nav, first-screen and security-headers on chromium and pixel-7 pass, 6 skipped; other projects and Lighthouse not run. Next: the owner tries it on a phone and decides | df32224
2026-12-28 | phase-11 | FV2 | DONE | Owner, on a real phone: swiping up did not scroll. The browser's own scroll and coasting fought the flights, film and live alike; one swipe is now one section (ADR-125, changes ADR-094 for fingers). Verify's parts PASS (1040 unit tests); e2e city-scene, city-load, city-nav, first-screen on chromium and pixel-7: 126 passed, 6 skipped; not tried on a real phone or in Safari. Next: the owner tries it again | 28a0c54
2026-12-28 | phase-11 | FV3 | DONE | Owner: swiping works well on the phone. Films 81 → 29 MB each (HEVC, with H.264 for phones without it); hosting proposed, not set up (ADR-126). Verify's parts PASS (1041 unit tests); the films played in Edge and WebKit; the e2e suite was not run again. Next: the owner picks the hosting | 87d42db
2026-12-28 | phase-11 | FV4 | DONE | Owner chose a GitHub release for the films: published as `city-film-1`, and Vercel's build copies them in and turns the film on for phones (ADR-126). Verify's parts PASS (1044 unit tests); e2e city-scene, city-load, city-nav, first-screen, security-headers on chromium and pixel-7 pass. Next: the owner tries the preview on a phone and merges | 411981a
2026-12-28 | phase-11 | FV5 | DONE | Owner merged PR #41 (de949bc): the films are live for phones, checked on code-hvs.vercel.app. The tools that make them are now in the project (`film:record`, `film:shrink`, ADR-127, branch `chore/city-film-tools`), tried on 3 s of the night film, not on a whole one. Verify's parts PASS (1050 unit tests); e2e not run: no change to the site. Next: owner reviews and merges | this commit
2026-12-29 | phase-11 | T3 | UPDATE | Owner's answers: the contact form works live, both FSA 2024 claims are right (the DAQ bullet now says "at Formula Student Austria"), Google sign-in still to set up, project details come last. Later the same day: lab sign-in works and the default is Night; the phone number and the five test visits are to be removed. Verify PASS (1050) | this commit
2026-12-29 | phase-11 | FV6 | DONE | Owner asked for half the travel time from Skills to Contact, on all devices: `PACE` (ADR-128); the films are played faster there, not made again. Verify PASS (1051 unit tests); e2e city-scene, city-load, city-nav, first-screen on chromium and pixel-7: 126 passed, 6 skipped. Timed in Edge: 11.7 to 11.9 s on a computer, the phone's film and the live city at a phone's size; not tried on a real phone. Next: owner reviews | 0dc7917
2026-12-30 | phase-11 | SL4 | DONE | `main` merged into `claude/relaxed-planck-mswayn`; the look-ahead counts in the visitor's seconds (`PACE`, ADR-128); the decision is now ADR-132, as 123 was taken. Verify PASS (1089 unit tests); e2e 110 passed, 7 skipped. Next: the owner times it, then decides | this commit
2026-12-30 | phase-11 | AS2 | DONE | The address is `https://code-hvs.com` (ADR-133), in the content file, README, the résumé and its PDF, and DEPLOY.md. Verify PASS (1089 unit tests); e2e seo, seo-assets, contact, shell, smoke and security-headers on chromium and pixel-7: 76 passed. The built files hold no `code-hvs.vercel.app`. Not deployed: the owner approves first, then redirects the old address in Vercel.
2026-12-30 | phase-11 | AS2 | LIVE | PR #49 merged (36e68c9). On https://code-hvs.com all 11 pages in the sitemap answer 200 with canonical links on the new address; both sitemap files, robots.txt and the résumé name it. 308 to the same path from `code-hvs.vercel.app/about`, `code-hvs.vercel.app/projects/six-layer-ecu` and `www.code-hvs.com/about`. Home and About open in Chromium with no console errors.
2026-12-30 | phase-11 | DD1 | DONE | The city opens at dusk (ADR-134); dusk can be saved as the default in the lab. Not pushed. Next: the owner reviews and merges, then chooses Dusk at /lab/ui | 2437153
2026-12-30 | phase-11 | DD1 | DONE | PR #51: three city-scene tests still assumed night; two now expect the dusk pictures, the one that counts white pixels on a panel is set to night, where it was measured. The owner asked for the merge once checks pass | (the commit that adds this line)
2026-12-30 | phase-11 | DD1 | DONE | The flying test waited 90 s for a flight that since ADR-132 loads the rest of the city first, and failed on main too: it now waits 180 s, as the test beside it does. In software here the load takes about 30 s, by night and at dusk | (the commit that adds this line)
2026-12-30 | phase-11 | IC1 | DONE | The site's icon is a cream H with a gold square (ADR-135), in every size; verify passes (1,091 unit tests), e2e seo-assets on chromium only. Not pushed. Next: the owner reviews | 402876a
2026-12-31 | phase-11 | FF1 | DONE | `?film=trial` on a computer (ADR-136). On this laptop's weak chip the film stays smooth and the 3D city is far too slow. Verify passes; e2e city-scene, first-screen, city-load, city-nav on chromium: 66 passed, 1 failed (`the rest of the city is loaded for the first flight`), which fails on `main` here too. Not pushed; the films are only on this computer. Next: the owner tries a computer with integrated graphics | d55b285
2026-12-31 | phase-11 | FF2 | DONE | Owner chose a preview link: the wide films are in the GitHub prerelease `city-film-wide-1`, and Vercel's build brings them. Verify passes. Next: the owner tries a computer with integrated graphics | f1a3b64
2026-12-31 | phase-11 | FF3 | DONE | Owner's test: the film stutters while 3D is built behind it. Weaker computers now get the film alone, and the city is built when they ask to fly (ADR-137). Verify passes; e2e city-scene, first-screen, city-load, city-nav, city-no-card on chromium: 67 passed, 1 failed (`the rest of the city is loaded for the first flight`: fixed by 70cdefb on `fix/second-flight-request`, not merged here). Next: add the four day and night wide films to `city-film-wide-1`, then push | c591735
2026-12-31 | phase-11 | SL5 | DONE | The request to fly was dropped while the load called off just before was still stopping; the e2e test failed on a computer with a graphics card. Now it counts at once (ADR-132). Verify PASS; e2e: that test 5 times in a row, city-scene and city-load on chromium 36 passed; other projects and Lighthouse not run. Not pushed | (the commit that adds this line)
2027-01-01 | phase-11 | LC0–LC11 | DONE | The owner's list: eight changes, one agent each, one that joined them (ADR-138 to 145). By the owner's word the tests were run once, at the end, and not before each commit. PR 52 and 53 merged. Not tried: a real phone, a weak computer, Firefox, Safari. Next: the owner reviews the pull request | (the commit that adds this line)
2027-01-01 | phase-11 | FI0–FI5 | DONE | Information first (ADR-146 to 148): the film in always-moving clips up to 4K for everybody, gates that open at once, short flights, the 3D city prepared ahead, a warning in place of the refusal. Not tried: a real phone, Firefox, Safari. Next: the owner tries the preview | (the commit that adds this line)

## Phase exit reports
<!-- Claude appends one report per finished phase: each acceptance criterion with ✅/❌ and evidence. -->

### Phase 10 exit report (2026-12-06, closed 2026-12-08 by phase 11 CI): PHASE 10 COMPLETE
| Criterion | | Evidence |
|---|---|---|
| T1–T7 DONE | ✅ | d28fec0 (audit), T2 axe, T3 LHCI, T4 stress, 1b58c03 (browsers), eab0b7b (SEO), c68f9da (health). |
| T8 fix list | ✅ | T8a 3a741f7, T8b 38a77da, T8c bfe1df2, T8d 7638c63, T8e a9cfc54, T8f 8362572 + 5d77920. |
| `npm run verify:full` passes | ✅ | Chromium, WebKit, iPhone 14 and Pixel 7 (68994b4, run alone): 608 unit tests; 740 e2e passed, 0 failed, 0 flaky, 128 skipped; LHCI mobile + desktop assertions met (4 URLs × 3 runs each). **Firefox:** the owner's last clean run (before 5d77920) was 214 passed, 1 failed: the lab AI terminal axe crash. 5d77920 scopes that audit to two checks, and both passed in Firefox in diagnostic round 3. A full Firefox run after 5d77920 was spoiled: it ran alongside this run and both shared one test server and `dist/`. **Deferred to phase 11 CI**, owner's call (2026-12-06). | **Closed 2026-12-08:** CI run 48022726554 (a03bfa2) is green on all five projects, Firefox included. Firefox needed Mesa software GL on the runner (ADR-053) and a reload between the two scoped audits (ADR-052 update).
| AUDIT.md complete: every requirement traced and verified | ✅ | 131 brief + 28 rule rows. Brief 127 ✅ / 2 ⚠️ / 2 ❌, CLAUDE.md 28/0/0. Open: B3.3/B10.2 gallery (backlog, owner OK), B14.2/B16.4 `PORTING.md` (phase 11 by plan). |
| Lighthouse and axe targets met and enforced in config | ✅ | `lighthouserc.cjs` + `lighthouserc.desktop.cjs` assert Brief §15; all pass. `a11y.spec` fails on serious/critical axe violations on every public route and state; the lab AI terminal is audited in two scoped passes (ADR-052). Contrast is measured on every browser (ADR-051). |
| Stress tests pass on all browsers | ✅ | `stress.spec` + `transitions.spec` green on the 4 projects above, and green in the owner's Firefox run before 5d77920 (which changed only `a11y.spec`). Final Firefox confirmation is in phase 11 CI. | Confirmed in CI runs 4 and 5 (bcba7b3, a03bfa2): Firefox green.
| Tag `phase-10-complete` | ✅ | Tagged on a03bfa2, the first commit with a fully green CI run (48022726554). |

**T8f resolution:** see ADR-051 (contrast: the probe froze no transitions; the hero scrim stopped short of the copy column) and ADR-052 (Firefox crashes the page when axe walks all of `/lab` after a terminal answer; isolated in four owner-run rounds; the audit is split). The landing → `/experience#bms` glide passed in the owner's re-run without a change, so it was most likely load timing.
**Running suites:** never run two Playwright suites at once on this machine. Both build into `dist/` and share port 4322 (`reuseExistingServer`).

### Phase 09 exit report (2026-12-05): PHASE 09 COMPLETE
| Criterion | | Evidence |
|---|---|---|
| T1 Auth core (HMAC sessions + invites, constant-time checks) | ✅ | 3ef7876. `auth.test.ts`: valid, expired, tampered, wrong scope, wrong secret. ADR-034. |
| T2 Middleware gate, lab headers, `prerender = false` | ✅ | a19a52d. `lab-gate.spec`: unauth → 302 with safe `next`, session → 200, tampered/foreign/expired → 302 + cleared. A prerendered lab page throws at build. ADR-035. |
| T3 Login (rate limit, generic error), invite → scoped session, logout, CLI-only invites | ✅ | 44790a0. `access.test.ts`, `make-invite.test.ts`, `lab-login.spec` (5/15 min per client, cross-origin POST refused, invite scoped to one route cannot open another, token stripped). ADR-036. |
| T4 Lab home, lab projects, template, gated builds | ✅ | c7761f1. `lab-home.spec`, `builds.test.ts`; `lab-sample` 404 publicly. ADR-037. |
| T5 Flags: json < `PUBLIC_FLAG_*` < lab cookie (session only) | ✅ | 84a361c. `flags.test.ts`, `lab-flags.spec` (toggle affects that session only; cookie ignored without a session). ADR-038. |
| T6 AiTerminal behind `aiChat`, zero JS when off | ✅ | d6adedb. `ai-terminal.spec` (no markup or JS on `/`, `/projects`, `/lab` when off; stream, stop, clear, Esc, mobile sheet when on). ADR-039. |
| T7 `/lab/agents` + `/lab/ml` with mock data, gated | ✅ | 83f5a10. `lab-ai-demos.spec`, `agentRun.test.ts`, `inference.test.ts`. ADR-040. |
| T8 `docs/FUTURE_AI.md` mapped to `chatClient` / `inference` | ✅ | 67bace5. |
| T9 Security review | ✅ | 201a804. Checklist below. ADR-041. |
| verify + e2e pass | ✅ | 564 unit tests, astro check, eslint, build; Playwright **182/182**. |
| `/lab/**` inaccessible without a session; invites scoped and expiring | ✅ | `lab-gate.spec`, `lab-login.spec`; invites ≤ 30 days, sessions ≤ 7 days and never outlive their invite (`access.test.ts`). |
| No lab content in static output, sitemap or search engines | ✅ | See T9 checklist. |
| Flags work at build time and per session | ✅ | `flags.test.ts` (env overrides), `lab-flags.spec`. |
| AI, agent and ML slots behind flags with mocks; FUTURE_AI.md written | ✅ | T6–T8. |
| Tagged `phase-09-complete` | ✅ | Tag on the commit that adds this report. Next: prompts/10-quality-a11y-perf-seo.md (recommend Opus). |

**T9 security checklist** (threat → mitigation → evidence)
- ✅ **Password brute force** → 5 attempts / 15 min per client (every attempt counts), one generic "Access denied." error, constant-time compare; closed (503) without `LAB_PASSWORD`. Evidence: `access.test.ts`, `lab-login.spec` rate-limit test.
- ✅ **Forged / tampered / expired cookie** → HMAC-SHA256 with `LAB_SECRET` (min length, fail closed 503), constant-time verify, expiry, scope check; bad cookies cleared. Evidence: `auth.test.ts`, `lab-gate.spec` "bad cookies".
- ✅ **Cookie theft** → `lab_session` and `lab_flags`: HttpOnly, Secure, SameSite=Lax, Path=/lab, Max-Age ≤ 7 days; no lab JS reads cookies; AiTerminal builds DOM nodes (no `innerHTML`/`set:html` in lab or AI code). Evidence: `lab-login.spec` cookie attribute asserts; grep.
- ✅ **Invite token leakage (Referer, history)** → `/lab/invite` 303s to the scope without the token; every lab response `Referrer-Policy: no-referrer`; invites only from the CLI (`npm run invite`), no HTTP route mints them. Evidence: `lab-login.spec` invite test, `lab-gate.spec` header asserts.
- ✅ **Open redirect** → `safeNext` accepts only same-site `/lab/…` paths (rejects absolute, `//`, backslash, control chars, `%2f`/`%5c`/`%2e`/`%00`, anything resolving outside `/lab`, the open routes); login POST with `next=https://evil.example/lab` lands on `/lab`. Evidence: `gate.test.ts` safeNext table, `lab-login.spec`, `lab-gate.spec` "odd lab paths".
- ✅ **CSRF on login/flags/logout** → Astro `checkOrigin` refuses cross-site form posts; SameSite=Lax. Evidence: `lab-login.spec` cross-origin POST → 403.
- ✅ **Search indexing** → `robots.txt` has `Disallow: /lab` (`seo.spec`); sitemap has no `/lab` URL (`lab-home.spec`, manual grep of `sitemap-0.xml`); `X-Robots-Tag: noindex, nofollow` + `<meta name="robots" content="noindex">` on every lab response (`lab-gate.spec`).
- ✅ **Cache / static leaks** → every lab response `Cache-Control: private, no-store`; all lab pages on demand (build fails if one is prerendered); `grep -rE "Lab Sample|lab-sample|UI lab|sample-run|Embed template" dist/ .vercel/output/static` → no matches; no `lab` path in the static output; no test or real secret string in `.vercel/output` or `dist/`; `.env.local` git-ignored. `/lab/*.html` never 200 (`lab-gate.spec`).
- ✅ **Path tricks** → manual probe (handler + local server): casing (`/LAB/ui`), percent-encoded letters (`/%6Cab/ui`), `//lab`, dot segments, `;`, `%00`, `%2F` → only 404 or the gated 302. Hardened: casing variants now 404 in middleware even with a session (`isLabPathVariant`, ADR-041; `gate.test.ts`, `lab-gate.spec` "security review").
- ✅ **Privilege mix-ups** → `lab_flags` honoured only with a verified session (`lab-flags.spec`); scoped sessions open their prefix only (`lab-gate.spec`); `/lab/builds` serves whitelisted file types from `lab-builds/` only, names/segments validated, `frame-ancestors 'self'` + `nosniff` (`builds.test.ts`).
- ⚠️ Accepted risk (not a failure): LabFrame's `allow-scripts allow-same-origin` sandbox suits owner-written builds only (ADR-037/041).

Notes:
- Owner: set `LAB_PASSWORD` and `LAB_SECRET` (≥ 32 chars) locally and on Vercel; without them the lab is closed (503). Check `/lab/embed` and a case variant like `/LAB` on the first preview deploy.
- Only test secrets from `tests/e2e/lab.ts` were used in this phase.

### Phase 01 exit report (2026-12-02): PHASE 01 COMPLETE
| Criterion | | Evidence |
|---|---|---|
| T1 Astro + TS strict; dev serves, build succeeds | ✅ | b8c893b. Astro 7.4.14, `astro/tsconfigs/strict`, `.nvmrc` 26, `engines` >=22.23.4 (ADR-002). Dev server rendered `/` in the preview pane; build OK. |
| T2 §14 tree + aliases resolve | ✅ | 0e1fead. Every §14 folder has a README (`.gitkeep` in `public/*`, `_README.md` in pages). A build importing `@core/utils/math` rendered `clamp(5,0,1)=1`. |
| T3 lint passes; guard proven | ✅ | 6abd843 (+ proof cf1c4f5). The fixture produced 7/7 `no-restricted-imports` errors (astro/config, astro:content, react, vue, svelte, @ui/*, ../ui/*); clean lint exits 0 once it was removed. |
| T4 `npm run test` passes; e2e runnable | ✅ | 46d78b2. Vitest 4/4 (jsdom); `npm run test:e2e` 1/1 (200 + h1, chromium on the preview build). |
| T5 `npm run verify` passes | ✅ | a41eee5. Exit 0: astro check 0/0/0, eslint clean, vitest 4/4, build complete. |
| T6 deps + config; ADR | ✅ | f87e15d. three, gsap, lenis, zod, fonts, @astrojs/vercel, @astrojs/sitemap; static + Vercel adapter + sitemap (filters /lab); ADR-006. |
| T7 env + ignore + robots | ✅ | 5e4c5b0. `git check-ignore -v .env.local` gives `.gitignore:17:.env*`; `.env.example` is tracked; robots.txt disallows /lab. |
| T8 resume + README | ✅ | c4115ed. `public/resume.pdf` is byte-identical (cmp) and served at /resume.pdf; README renders. |
| `npm run verify` passes (final) | ✅ | Re-run at exit: exit 0. |
| DECISIONS updated (versions + deps) | ✅ | ADR-002 to ADR-006. |
| No secrets committed | ✅ | `git grep -i "re_"` hits only CORE_FORBIDDEN, FUTURE_AI and the checklist text; strict `re_[A-Za-z0-9]{16,}` finds nothing. |
| Tagged `phase-01-complete` | ✅ | Tag on the commit that adds this report. |

Notes: `npm audit` reports build-time-only advisories via @astrojs/vercel (ADR-006, backlog). Prettier skips owner docs (ADR-003).

### Phase 02 exit report (2026-12-02): PHASE 02 COMPLETE
| Criterion | | Evidence |
|---|---|---|
| T1 token JSON (primitive/semantic) validates (zod) | ✅ | 97145da. 7 files, `scripts/tokens.schema.ts`; tests cover bad refs, duplicate vars, non-kebab keys (ADR-007). |
| T2 build → tokens.css + tokens.ts; predev/prebuild; change test | ✅ | d0f975e. Reduced-motion block zeroes `--dur-*`; test edits a JSON copy and sees `--color-bg: #123456`; drift test keeps committed output in sync. |
| T3 contrast checker, AA table | ✅ | 6e70cec (table in commit body). Now 35 pairs (added on-success in T8), all pass; lowest 3.69 (text-faint on surface-2, large-only). No token value changed. |
| T4 reset/global/utilities, fonts, preload, type page, no FOIT | ✅ | 47d7c83. fontsource `font-display: swap`; display 700 preloaded; fonts verified loaded in the preview (ADR-008). |
| T5 runtime + reducedMotion; tests; no framework imports in core | ✅ | 64948b2. Lifecycle, idempotency, unknown-warn, bad JSON, fault isolation tests; ESLint guard + grep find no framework/ui imports in `src/core`. |
| T6 magnetic, ripple, reveal, scramble, glitch | ✅ | 14631a7. Each test: attach → simulate → cleanup → 0 listeners. Glitch: ≤3 flashes in 1 s of constant hovering. |
| T7 tilt, counter, parallax, cursorLabel, sound | ✅ | 2a472b8. Counter formats 20x/190+/60%/1,200/3.5k; sound off by default, storage-throw safe. |
| T8 Button, Link, Text, Heading, Icon + behaviorAttrs | ✅ | 2af7eba. JSDoc headers with props + 3 customization levels on every component (ADR-009). |
| T9 Section…Modal, keyboard-operable, visible focus | ✅ | f646b6c. Modal keyboard pass in the preview: Enter opens, Tab wraps inside, Esc closes, focus returns; tooltip Esc dismiss; focus ring on every control. Tooltip + modal added as behaviors (12 total). |
| T10 /lab/ui + customization demo + Playwright smoke | ✅ | 4b28d48. E2E 5/5: no console errors at 360 & 1440 px, no horizontal scroll, modal, toast. |
| `npm run verify` passes | ✅ | 66 unit tests, astro check 0/0/0, eslint clean, build OK. |
| Contrast table passes AA | ✅ | `npm run contrast`: all 35 pairs PASS. |
| Zero hard-coded colors/durations/z-indexes in `src/ui/**` | ✅ | `grep -RnE "#[0-9a-fA-F]{3,6}\|[0-9]+ms" src/ui` → 0 hits. Exceptions (not global layering): `z-index: -1/-2` on decorative pseudo-layers inside an `isolation: isolate` context (button.css HUD frame, HudFrame, ripple ink); `font-size: 100%` on `html` (respects the user's default). |
| All behaviors unit-tested and reduced-motion-safe | ✅ | 12 behaviors tested; motion behaviors no-op or reset under reduced motion (tests flip the media query live). |
| Customization demo shows all 3 levels | ✅ | `/lab/ui#customize`; e2e asserts the instance button has `--btn-bg: var(--color-accent)` and `data-behavior="ripple magnetic glitch"`. |
| Tagged `phase-02-complete` | ✅ | Tag on the commit that adds this report. |

Notes: `/lab/ui` is public until phase 09 (robots.txt + sitemap already exclude /lab; page has `noindex`). BaseLayout now renders IconSprite + Toast region and boots behaviors; phase 04 extends it.

### Phase 03 exit report (2026-12-02): PHASE 03 COMPLETE
| Criterion | | Evidence |
|---|---|---|
| T1 schemas in core, re-used by collections; valid + invalid tests | ✅ | ebc7ace. `src/core/content/{types,siteTypes,primitives}.ts`; `src/content.config.ts` (Astro 7 rejects `src/content/config.ts`, ADR-010). `astro check` 0/0/0; `astro sync` validates the collections. |
| T2 site data matches resume | ✅ | c398299. `tests/unit/content/site.test.ts` pins name, location, email (`_verify: true`), phone (`showPhone: false`), domain, socials, education, nav; flags all false except `labTeaser`. |
| T3 three roles, bullets 4 / 4 / 3, highlights, skills | ✅ | 0df5ca7. Test asserts counts, periods, and that every metric figure appears in a bullet. |
| T4 five projects + lab sample, all validate, TODOs listed | ✅ | 65c0963. Five sections each; `featured: true`, `sceneProp` set; `lab-sample.md` (`visibility: lab`). TODOs in "Questions for owner". |
| T5 skills `usedIn`, integrity test | ✅ | 32ab244. 5 groups; refs resolve to public slugs/anchors; role↔skill links agree both ways; test proven to fail on a broken ref (`orion-site`). |
| T6 selectors + adapter, unit-tested incl. visibility | ✅ | b944cf0. 14 selector tests; adapter built in a throwaway page: featured order, timeline, hero stats `20x,190+,Best Firmware`, rendered headings; `lab-sample` excluded. |
| T7 owner README; dummy project shows in `getPublicProjects` | ✅ | 94c0a08. Dummy added per README appeared in public/featured/category selectors, then removed. |
| `npm run verify` passes | ✅ | 109 unit tests, astro check 0/0/0, eslint clean, build OK. |
| Referential-integrity test passes | ✅ | `tests/unit/content/integrity.test.ts` (6 checks). |
| Questions for owner updated | ✅ | Email, resume wording, per-project TODOs, GitHub repos. |
| Tagged `phase-03-complete` | ✅ | Tag on the commit that adds this report. |

**Traceability spot-check (10 items, resume → file):**
1. Lead, Mar 2025 – Sept 2026 → `experience/lead.json` period `2025-03`–`2026-09`.
2. 20x processing / 8x inter-node transfer → `lead.json` bullet 3 + `projects/six-layer-ecu.md` metrics.
3. 190+ sensor channels at 100% uptime, FSA 2024 → `experience/daq.json` bullet 1, headline metric 2.
4. ~60% less post-session data prep, custom DBC files → `daq.json` bullet 2.
5. Lap analysis 3x faster → `daq.json` bullet 3 + `projects/lap-analysis-toolchain.md`.
6. 40% fewer cell faults, 25% longer run time → `experience/bms.json` bullet 1.
7. Python/Tkinter GUI, 2.5x faster debugging → `bms.json` bullet 3.
8. Verse: React/Electron, PostgreSQL, Google Gemini → `projects/verse-job-tracker.md` stack + Approach.
9. CGPA 8.98 / 10 (through Semester 6), Honors in DS & ML → `site/education.json`.
10. Best Firmware Award, Formula Bharat 2026, 40+ national EV teams → `site/achievements.json`.

Notes: the Web/Design skill group comes from Brief §2 (not the resume), so its `usedIn` lists are empty. Project body prose that is not a resume fact is a `TODO(owner):` line; phase 08 should decide how TODO lines render (hide them in production).

### Phase 04 exit report (2026-12-03): PHASE 04 COMPLETE
| Criterion | | Evidence |
|---|---|---|
| T1 BaseLayout: no-js→js, SEO, skip link, landmarks, ClientRouter, behaviors, persisted layers | ✅ | c4aa31e. `shell.spec`: a property set on the live `#site-header` survives a client navigation (same DOM node). Canonical, OG and Twitter tags; `noindex` prop. |
| T2 Route stubs, all build, e2e 200 + h1 | ✅ | 4636106. `smoke.spec`: 7 routes (one project slug) give 200 and exactly one visible h1; unknown path gives 404 "Signal lost"; /lab is noindex. 13 pages built. |
| T3 Nav (desktop + mobile), keyboard-only, no CLS on menu open (measured) | ✅ | dd4a3a2. `nav.spec`: Tab → Enter navigates and `aria-current` follows (prefix match on /projects/x); hides on scroll down, shows on scroll up, glass > 40px; menu opens by keyboard, Tab trapped, Esc restores focus, `main` inert, layout-shift total **0**, h1 box and `clientWidth` unchanged. |
| T4 Footer, external links safe + ↗ | ✅ | e959319. `footer.spec`: GitHub/LinkedIn have `target=_blank`, `rel="noopener noreferrer"`, ↗ and the screen-reader hint; mailto and resume (200) are present; the sound toggle persists across navigation; back to top works; the motion indicator reads "reduced" under reduced motion. |
| T5 Presets (promise + kill, reduced variants) + Lenis; unit tests with GSAP mocked | ✅ | 848339b. `presets`, `loaderSequence`, `lenis` and `easing` tests (26) mock GSAP/Lenis and cover both motion branches, kill-safety, ticker sync, scroll-lock pause and reduced-motion teardown. ADR-012. |
| T6 Loader: 1.2–6s, skip, short repeat, no-JS none, aria-busy, removed, h1 underneath | ✅ | 5898cfb. `loader.spec`: gone within 6s (≥ 1.2s), h1 visible; Skip; repeat visit `data-loader-state=short` < 1.2s; never shown on client navigation; reduced motion: shutters never transform (fade only); JS disabled: never visible. 7 controller unit tests. |
| T7 Transitions: leave/wipe, focus h1, announce, reverse on back, rapid navigation safe | ✅ | d6ed0fb. `transitions.spec`: 5 rapid clicks end with the overlay hidden, main opacity 1, no inline motion styles, no console errors; h1 focused; `.astro-route-announcer` (aria-live) has the title; `data-reverse=true` on back and scroll restored to 150px; reduced motion settles. |
| T8 Cursor: states, pointer:fine + no reduced motion only, one rAF, disable restores system cursor | ✅ | 14426f9. Unit: never more than one pending frame, the loop sleeps when settled, link/hidden/label/target states, turning on reduced motion removes `has-cursor` and every listener. `cursor.spec`: grows over links; under reduced motion `body` cursor is `auto`. |
| T9 360/768/1280/1920 + 200% zoom, MOTION.md, Lighthouse a11y ≥ 95 | ✅ | e606fb0 + 7d6d00d. `responsive.spec` (5 sizes × 7 routes): no horizontal overflow, h1 clear of the nav, focus order skip → nav → main with a visible ring. Fixed: long Tags overflowed /skills at 360px. `docs/MOTION.md`. **Lighthouse 13.6.0: accessibility 100, best practices 100, SEO 100** on `/`, `/projects`, `/contact`. |
| `npm run verify` passes; e2e passes | ✅ | 163 unit tests, astro check 0/0/0, eslint clean, build OK; Playwright **47/47** (incl. `cls.spec`); `prettier --check .` clean. |
| Rapid-navigation test passes | ✅ | `transitions.spec` (above) + controller unit tests: a repeat leave reuses the motion, a stale enter never resets a newer leave, the watchdog undoes a cancelled navigation. |
| Reduced motion end to end | ✅ | Loader fades only; transitions are opacity-only and settle; Lenis and the custom cursor are off; the nav, menu and indicator are instant (0ms tokens); the footer indicator says "reduced". |
| No CLS from loader, menu or transitions | ✅ | `cls.spec`: layout-shift total **0.0008** from first paint across the loader and 3 navigations (budget 0.05); menu open = 0. |
| Tagged `phase-04-complete` | ✅ | Tag on the commit that adds this report. |

Notes:
- **Lighthouse here:** this machine's sandbox cannot spawn the full `chrome.exe`, so Lighthouse ran with `CHROME_PATH` set to Playwright's `chrome-headless-shell.exe` (`npx lighthouse@13.6.0`; not a project dependency). Phase 10 should re-run it in CI or a normal browser.
- **Astro 7 runs one dev/preview server per project:** stop any `astro preview` before `npm run test:e2e`, or Playwright's webServer fails to start.
- New behaviors: `soundToggle` and `scrollTo` (14 total). Lenis `anchors` is off (ADR-012).
- Raw `z-index: -1` on the mobile menu panel stays inside the nav's own stacking context (same local-layer exception as the phase 02 pseudo-layers).

### Phase 08 exit report (2026-12-05): PHASE 08 COMPLETE
| Criterion | | Evidence |
|---|---|---|
| T1 `/projects` filter (Flip, `?c=` sync, empty state), shared ProjectCard | ✅ | 192fffb. `projects.spec`. ADR-026. |
| T2 Project detail pages: hero, write-up, links, pager; TODO(owner) quiet in prod; Mermaid cache | ✅ | 5a057f1. `project-detail.spec` incl. AA sweep. ADR-027. `npm run diagrams` not run end to end (npx blocked by the sandbox; no fence in content yet). |
| T3 `/experience`: roles, achievements, education; hash glide after the transition | ✅ | a3a718c. `experience.spec` incl. AA sweep. ADR-028. |
| T4 `/skills`: evidence links + constellation map | ✅ | eaddcf2. `skills.spec` incl. no-JS and AA sweep. ADR-029. |
| T5 Contact core: schema with bot signals, provider seam, Resend over fetch, rate limit | ✅ | e26f0ef. Unit tests in `tests/unit/core/contact`. ADR-030. |
| T6 `/api/contact` + `/contact` | ✅ | 3734040. `contact.spec`: inline errors, blur-then-change, valid send (console provider), honeypot quiet success, failure mailto, typed API errors, side panel, no-JS, AA sweep. ADR-031. |
| T7 SEO: template, OG images at build time, JSON-LD, sitemap | ✅ | cb12923. JSON-LD schema check (`tests/unit/core/seo/jsonLd.test.ts`); 10 PNGs in `dist/client/og`; `seo.spec`. ADR-032. |
| T8 Detail-page QA, Lighthouse, no console errors | ✅ | 98c6bf6. `detail-journey.spec` (every detail page by in-page links, back/forward through all of it, waypoints and dimming, no console or page errors); widths via `responsive.spec` + screenshots at 360/768/1920 reviewed. Fixed: Back restored a clamped scroll position. ADR-033. |
| Lighthouse on `/projects/six-layer-ecu` + `/contact` | ✅ | Lighthouse 13.6.0, headless shell (as phase 07). **ECU mobile 88 / 91 / 90** (FCP 1.2 s, LCP 1.2 s, TBT ~380 ms, CLS 0), **desktop 100**; **/contact mobile 92 / 92 / 90** (TBT ~350 ms, CLS 0.001), **desktop 98**. Accessibility, best practices, SEO **100** on all; `errors-in-console` passes. |
| verify + e2e pass | ✅ | 455 unit tests, astro check, eslint, build; Playwright **140/140** (two full runs). |
| Contact form end to end with the console provider; spam guards tested | ✅ | `contact.spec` against the production build (serve-build + `CONTACT_PROVIDER=console`); honeypot, time-on-form, rate limit (unit + per-client e2e addresses). Resend not exercised: no key yet (owner, 2026-12-04). |
| No secrets in the repo or responses | ✅ | Only `.env.example` (empty values) is tracked; secrets via `astro:env` server secrets; `contact.spec` asserts API bodies carry no key or provider details; handler logs carry no content. |
| Every page has a unique title, description and OG image | ✅ | `seo.spec` walks the sitemap: unique title/description/image, canonical = sitemap URL, each image a 1200×630 PNG; `pages.test.ts` checks uniqueness at the source. |
| Tagged `phase-08-complete` | ✅ | Tag on the commit that adds this report. Next: prompts/09-lab-flags-ai-future.md |

Notes:
- `npm run preview` is now `scripts/serve-build.ts` (Vercel output); `astro preview` cannot run with the Vercel adapter and an on-demand route (ADR-031).
- `CONTACT_PROVIDER=console` is for local e2e only; never set it on Vercel.
- Lighthouse still runs on the headless shell (sandbox); phase 10 should re-run with full Chrome.
- Playwright now uses a quarter of the cores (8 here); at 16 workers the SwiftShader scene specs made timing checks flaky (ADR-033).

### Phase 07 exit report (2026-12-03): PHASE 07 COMPLETE
| Criterion | | Evidence |
|---|---|---|
| T1 Hero: SSR name + value prop, loader-gated scramble, 3 headline stats count up, CTAs, socials, scroll cue | ✅ | 49f299d. `landing.spec` hero tests incl. no-JS. ADR-020. |
| T2 Scroll ↔ camera binding, reversible, killed on navigation | ✅ | a095c2d. `landing-scroll.spec`: both directions, leave mid-scroll, reduced motion (cuts), scene off. |
| T3 Featured projects strip + `scene.highlight` | ✅ | a9a4ea4. Pinned strip ≥ 64rem, stack below; focus lights the billboard (+2–4 draws). ADR-021. |
| T4 Experience timeline, scroll-drawn line | ✅ | f0f019e. Line 0 → 1 with scroll, nodes reached; complete under reduced motion. |
| T5 Skills: 4 clusters, chips light related cards + props; keyboard + touch | ✅ | 5c04f58. Focus/Enter pin and tap-toggle e2e. ADR-022. |
| T6 Contact CTA + copy email (clipboard, announced toast, select fallback) | ✅ | 078f6f0. Clipboard, fallback and no-JS e2e. ADR-023. |
| T7 Rhythm + AA over the scene, measured; method in MOTION.md | ✅ | 6775b74. `landing-contrast.spec` passes per section, scene live + poster, 1440 + 390 (also checked 1920, 768, 360). ADR-024. |
| T8 QA: widths, scene on/off, reduced motion, slow 3G, Lighthouse, journey e2e | ✅ | 7219bc5. `responsive.spec` 360/768/1280/1920/2560 + 200% zoom; scene-on screenshots at 360/1280/2560 reviewed; slow 3G: text uncovered at 6.0s, scene ready ~20s (`landing-network.spec`; was a blank loader to 12–18s, fixed, ADR-025); journey e2e lands on `/projects` with `data-waypoint="projects"`. |
| Lighthouse on `/` meets §15 | ✅ | Lighthouse 13.6.0 (headless shell, as in phase 04). **Mobile: performance 91 / 91 / 92** (3 runs; FCP 0.9 s, LCP 0.9 s, TBT ~350 ms, CLS 0, SI 3.4 s), **accessibility 100, best practices 100, SEO 100**. **Desktop: 97 / 100 / 100 / 100** (TBT 40 ms, CLS 0). Before the font fix mobile was 84 / 92 / 89 with CLS 0.016. |
| verify + e2e pass | ✅ | 350 unit tests, astro check, eslint, build; Playwright **100/100**. |
| Every section concise, accurate, links to its detail page | ✅ | Hero → /projects, /contact; projects → /projects + each project; experience → /experience#role; skills → /skills; contact → /contact. All copy comes from `src/content` (stats = headline metrics, roles = timeline, chips = skills.json `usedIn`). |
| Scroll/camera reversible, no leaks on navigation | ✅ | See T2; the journey e2e adds a full scroll then leave. |
| Text contrast over the scene verified | ✅ | See T7. |
| Tagged `phase-07-complete` | ✅ | Tag on the commit that adds this report. Next: prompts/08-detail-pages-contact.md |

Notes:
- Lighthouse runs against Playwright's `chrome-headless-shell` (this sandbox cannot spawn full Chrome); mobile TBT is mostly scene/router boot under 4× CPU throttling in SwiftShader. Phase 10 should re-run with full Chrome.
- The slow-3G e2e bound is 8 s (6.0 s alone) to survive a loaded parallel run; the regression it guards was 12–18 s.
- The contact section publishes `profile.email`; the owner question on that address (below) is still open.

### Phase 06 exit report (2026-12-03): PHASE 06 COMPLETE
| Criterion | | Evidence |
|---|---|---|
| T1 Theme system; console swap visibly changes mood | ✅ | d2870b2. `setTheme('desertDune')` blends over 1.2 s (instant under reduced motion), gated by `sceneThemeSwitcher`; runtime unit test covers gating, blending and the reduced-motion cut. ADR-016. |
| T2 Sky, singularity, fog, particles, light cones; low ≥ 45 fps estimate | ✅ | c6f1ae7. `renderer.info` logged in the commit. |
| T3 Instanced skyline, window shader, spires, trim; skyline ≲ 60 draws | ✅ | 89e1abe. Draw calls and triangles logged in the commit. |
| T4 Signage + holographic billboards; brand grep clean | ✅ | 62fa63a. Original text only; billboards come from featured-project data. |
| T5 Deck + white workstation, live monitors ≤ 10 fps → `/skills` | ✅ | e9696bd. |
| T6 EV → `/experience`; LiDAR → driverless-perception; PCB tower → six-layer-ecu | ✅ | 9f88de7. Hover effects unit-tested. |
| T7 CAN streams, battery tower, trophy, singularity (lab or toast), flyers | ✅ | 93aa058. |
| T8 Rim glow, clamped HUD tooltip, click + Enter; a11y mirror; Tab reaches every prop | ✅ | 1aece0f. `scene-mirror.spec`: 13 objects reachable by Tab, exact labels + descriptions, Enter routes. ADR-017. |
| T9 All 7 waypoints text-safe at 1440 and 390; detail dim ~70% + blur on medium/high | ✅ | 3458d56. Per-waypoint descriptions in the commit; framing test keeps every focus on screen at both sizes. ADR-018. |
| T10 Merge/instance, asset gate + ADR, frozen matrices, real fallback poster, fps/draw-call table | ✅ | 9c91ee8. Dev GPU 111 / 111 / 117 fps (display-capped) at 115 / 115 / 51 draw calls (high / medium / low); first-frame long task 387 → 68 ms; 0 KB of 3D assets (all procedural); `scene-fallback.avif` is a 1600×900 hero render (57 KB). ADR-019. |
| T11 QA; SCENE.md prop + theme guides; no console errors; no memory growth over 20 navigations | ✅ | 667fc37 + c269a67. `scene-qa.spec` (8 tests, fail on any console error); dev server: geometries / textures / programs 58 / 24 / 78 before and after 20 navigations and a hover. No defects found. |
| verify + e2e pass | ✅ | 310 unit tests, astro check, eslint, build; Playwright **72/72**, two full runs after c269a67. |
| Every §4 prop present, interactive and routed; mirror complete | ✅ | Registry: workstation, orion-ev, lidar-scanner, pcb-tower, can-stream, battery-tower, trophy, singularity + 4 billboards = 13 mirror entries, each with the §4 route. |
| Original designs only; third-party models CC0 and logged | ✅ | Every prop is procedural code; no model or texture files ship (`npm run assets`: 0 KB). Grep for franchise and brand names across `src/core/scene`, `src/ui`, `public`: only an aesthetic note in a code comment, nothing rendered. |
| Perf budgets per tier; fallback poster is a real render | ✅ | See T10. High and medium above 60 fps / 45 fps targets on the dev GPU; low 51 draw calls. Poster rendered by `scripts/capture-fallback.ts`. |
| Theme swap works | ✅ | See T1. |
| Tagged `phase-06-complete` | ✅ | Tag on the commit that adds this report. Next: prompts/07-landing-page.md |

Notes:
- Headless SwiftShader (software WebGL) runs the full world at 31 / 31 / 21 fps and spends ~850 ms on the first visible frame; that is software rasterisation, not boot code (the real-GPU first frame is 68 ms). Scene e2e specs run under `test.slow()` for this reason.
- Draw calls on high/medium include ~16 post passes and the selective-bloom redraw of the scene; the scene itself is ~50 draws.
- The hero shot does not show the workstation (it is the skills waypoint's subject); the 404 light cone is bright. Both judged acceptable in T9 screenshots.
- **Found at exit:** the `/lab/scene` mount/dispose ×10 e2e read `calls=0` under parallel load. Since T10 nothing draws before compile, and the harness's 8 s ready guard could fire first. Guard raised to 30 s and the spec given 3 minutes (c269a67); then 72/72 twice.

### Phase 05 exit report (2026-12-03): PHASE 05 COMPLETE
| Criterion | | Evidence |
|---|---|---|
| T1 API + types compile; emitter test | ✅ | f31b912. `createScene` contract documented first in `api.ts`; `types.ts` is three-free; emitter tests (typed payloads, once, isolation, unsubscribe during emit). ADR-013. |
| T2 Engine; mocked dispose test; 10× mount/dispose no growth | ✅ | dbf58dd. Fake renderer proves geometries, materials, textures (incl. shader uniforms), render targets and listeners are released. `scene-engine.spec`: 10 cycles on one canvas, each drew, each `disposed leaked=0g/0t`, identical live counts per cycle. |
| T3 Camera rig; pure-fn tests (mapping, damping, clamps) | ✅ | 67db4af + 8e55889 (fixture fix). `cameraMath.test`: ±12°/±6°, ±0.3, 0.06/frame at 60 fps and 120 fps = 30 fps; rig: flyTo, superseded flights resolve, scrubPath through waypoints, reduced-motion cut/snap. `gyro` flag (ADR-013). |
| T4 Every Brief §3 route maps to a waypoint | ✅ | 6930d21. `waypoints.test` over the shared e2e `ROUTES` + /404 + unknown paths. Flight ≈ 900 ms; reduced motion < 100 ms (e2e). |
| T5 Detection + downgrade tests | ✅ | 8959075. 15 tests: tier table, weak GPUs, override (URL > storage, `auto` forgets, storage throws), probe 44 vs 46 fps; runtime: probe steps down once, never for chosen tiers. |
| T6 Boot % tracks real loading | ✅ | 0530353 (+ 42b7b91). `/lab/scene` with the texture held: progress climbs, monotonic, 1.000 before ready, no third-party requests. First visit (`scene-canvas.spec`): boot bar holds at **21 %** for 2.4 s past the 1.2 s minimum while `test-panel.png` is held, then finishes. Decoders: three's bundled same-origin copies (ADR-015). |
| T7 Boxes hoverable and clickable; events logged | ✅ | 8b8db6c. Harness logs `hover box-…`, `click box-… → /route`, `hover —`; unit: one raycast per frame, only after movement; DOM controls block. |
| T8 FPS at/above target; renderer.info logged | ✅ | ffd691e. Dev GPU (headless Chromium, ANGLE D3D11): **60 fps** on high/medium/low; 28 calls with post, 6 without. SwiftShader auto-detects low (60 fps). ADR-014. |
| T9 Same canvas across navigation; initial bundle excludes three | ✅ | 42b7b91. One `[data-scene-gl]` keeps a probe property through 3 navigations; initial JS on `/` **73.1 KB gzip** (10 files, no `WebGLRenderer`), lazy engine ≈ 200 KB gzip. Hover shows the HUD tooltip + cursor target; click navigates. |
| verify + e2e pass | ✅ | 251 unit tests, astro check 0/0/0, eslint clean, build OK; Playwright **62/62** (run twice). |
| `src/core/scene` has zero framework imports | ✅ | ESLint guard clean on `src/core`; grep for astro/react/vue/svelte/@astrojs/@ui in `src/core/scene` finds nothing. |
| three.js lazy; initial JS within §15 | ✅ | Dynamic `import()` after first paint; 73.1 KB gzip < 120 KB, enforced by `scene-canvas.spec`. |
| Mount/dispose doesn't leak; context-loss fallback | ✅ | Leak report above; `scene-canvas.spec`: `loseContext()` → state `lost`, fallback + note visible → `restoreContext()` → `ready`. No WebGL2 and `?quality=off` → no canvas, fallback + note. |
| Reduced motion: static camera | ✅ | Look input attaches no listeners (unit: pointer moves leave the camera on the waypoint); `setWaypoint` cuts (e2e < 100 ms) behind `fadeCut` (opacity only, unit-tested); `scrubPath` snaps. |
| `docs/SCENE.md` | ✅ | API, events, waypoints, tiers, how to add a prop, debugging. |
| Tagged `phase-05-complete` | ✅ | Tag on the commit that adds this report. |

Notes:
- **Process slip:** 67db4af was committed while verify had one failing test (flags fixture missed `gyro`); fixed in 8e55889. Commits since then go through a gate that commits only when verify exits 0.
- **FPS in the app's browser pane** couldn't be measured: the pane gets no animation frames while the app window is not in view. GPU numbers come from headless Chromium on the same machine.
- Shell e2e specs run with the scene off (`fixtures.ts` `sceneQuality`); scene specs opt in (tests/e2e/README.md).
- **e2e flake found at exit:** about 2 of 14 full runs hit a `waitForURL` timeout. Cause: the hover/click test clicked while the camera was still easing toward the new mouse-look, so the box could drift from under the pointer. The test now lets the camera settle and re-checks the hover before clicking; then 5/5 on that test and 62/62 on 3 more full runs.

## Backlog (ideas parked for later; do not do them now)
- Interactive mini-game / "stay longer" feature (explicitly deferred by owner).
- ~~Phase 08: hide `TODO(owner):` lines in production~~ done in phase 08 T2 (ADR-027).
- ~~Phase 06 leftovers~~ waypoints, test assets, fallback and the DOM mirror were done in phase 06; the covered-canvas pause is now phase 10 T8d.
- Phase 06/10: if bloom's darken pass costs too much with the real props, move to the `postprocessing` library or half-res bloom (ADR-014).
- Phase 10: re-run Lighthouse with full Chrome (or CI); the font-swap CLS was fixed in phase 07 T8 (ADR-025), so re-check whether the 0.0008 on other routes is gone too.
- Phase 11: re-run `npm audit`; `@astrojs/vercel` 12 pulls vulnerable `path-to-regexp` + `tar` (build-time only, ADR-006).

- **Project gallery** (Brief §3/§10): build when the owner supplies photos/plots/screenshots (owner OK 2026-12-05; AUDIT B3.3/B10.2).

## Questions for owner
- ~~Matrix key labels in capitals?~~ **Yes (2026-12-21).**
- Neon-deck: `public/resume.pdf` is now neon-deck's copy, without the phone number. Keep it?
- Analytics (ADR-121): the dev server's 4 views of `/tmp-analytics-preview` and 1 of `/` (2026-12-18): **delete them (owner, 2026-12-29).** That week is closed, so they are part of one saved summary; Claude needs its figures from Neon to write an exact correction.
One checklist (phase 11 T6, 2026-12-08). Tick items here or tell Claude. Answered items are at the bottom.

**Deploy (blocks T3)**
- [x] The site is deployed and the contact form works on it (owner, 2026-12-29).
- [ ] Google sign-in for the lab is not set up yet (owner, 2026-12-29): DEPLOY.md §8. Optional; the user ID and password work without it.
- [ ] Preview access for smoke tests and CI Lighthouse: create the Protection Bypass for Automation secret and add it to GitHub as `VERCEL_AUTOMATION_BYPASS_SECRET` (DEPLOY.md §5), or turn preview protection off.
- [x] The domain code-hvs.com is bought and opens over https (owner, 2026-12-30).
- [x] code-hvs.vercel.app redirects to code-hvs.com in Vercel (checked 2026-12-30).
- [ ] Optional: verify code-hvs.com in Resend and set `CONTACT_FROM_EMAIL`. Without it, mail only reaches the Resend account owner's inbox (DEPLOY.md §4).
- [ ] After the first preview: sign in to `/lab` and check that `/lab/embed` shows the framed "hello" build (static builds ship via `includeFiles`; verified locally only, ADR-037).

**Privacy (new since the repo went public)**
- [ ] Your **phone number**: remove it (owner, 2026-12-29). The text files were cleaned from `main`'s history on 2026-12-18; what is left is the first `docs/source/resume.pdf` (blob `58b3a58f`), in the history of every branch and tag, and the old files behind pull requests 1 to 8, which only GitHub Support can clear. Claude's session may not push to `main`, so the owner runs the cleanup.

**Content (24 `TODO(owner)` lines; each shows "Details coming soon" in production until answered)**
The owner sends the project details last (2026-12-29).
- [ ] `six-layer-ecu` (5): what limited the old setup; layer stack-up, ground separation, EDA tool, RTOS; block diagram + CAN FD bitrate + what each radio is for; how 20x/8x were measured + photos; lessons.
- [ ] `driverless-perception` (5): detection targets + latency/range goals; calibration, time sync, fusion method, ROS?, language/compute; diagram; measurable results + media; lessons.
- [ ] `lap-analysis-toolchain` (5): the manual process before; libraries, logger file formats, DBC decoding; diagram; example plots + GitHub link; lessons.
- [ ] `verse-job-tracker` (5): the problem it solved; what "secure" covers + how Gemini output is validated; diagram, dates, solo?; outcomes, screenshots, links; lessons.
- [ ] `orion-website` (4): Node.js's role + sole developer?; site structure; **live URL**, outcomes, screenshots; lessons.
- [x] Resume wording: **both right (owner, 2026-12-29).** The owner did lead the software team at FSA 2024, and the endurance finish is a first for an Indian EV team at Formula Student Austria; the site's DAQ bullet now says where.
- [ ] GitHub repos (phase 03): should other public repos from github.com/hrsin be listed as projects? Which ones? (The 5 resume projects stay until you answer.)

**Quality**
- [x] Firefox e2e: green in CI since 2026-12-08 (runs 4 and 5); `phase-10-complete` tagged on a03bfa2.

**Answered**
- ~~Email: publish `code.hvs@gmail.com`?~~ **Yes (2026-12-04)**; `_verify` removed.
- ~~Social icons: generic glyphs or official marks?~~ **Generic glyphs (2026-12-02)**, ADR-009.
- ~~GitHub remote: name/visibility?~~ **`code-hvs`, created 2026-12-07; made public 2026-12-08 for CI minutes and runner size.**
- ~~Resend key ready?~~ **Yes (2026-12-07).** DNS provider: not chosen yet (see above).
