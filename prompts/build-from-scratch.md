# Build the code-hvs portfolio from scratch

**For the owner.** Put this file, alone, in an empty folder. Open Claude Code there in auto mode and send:

> Build the site described in build-from-scratch.md, all of it, without stopping to ask me anything.

If a session ends early, send in the same folder: `Continue the build in docs/BUILD.md from docs/PROGRESS.md.`

Everything below is written to the model that builds.

---

# Part 0. How to work

You are building a production website from an empty folder, alone, to the end. This file has every requirement, every decision and all the data. Read Parts 0 to 21 in full before writing code. The file is long: read it in slices. Do not read Appendix A line by line; a script unpacks it (0.3). Read only its `content.yaml`.

## 0.1 Working without a supervisor

- **Never ask a question and never wait for approval.** Where this file is silent, choose what a careful senior engineer would, write one line about it in `docs/DECISIONS.md`, and go on.
- If two statements here conflict: security and privacy win, then accessibility, then content facts, then behaviour, then looks.
- If a package version cannot be installed, take the nearest compatible one and note it. If an API differs from what is written here, read the installed package's own types and docs, and keep the behaviour.
- If something cannot be done on this machine (no graphics card, no network, no browser for a test), do everything else, build the described fallback, and list it in the final report. Never fake a result, a test or a figure.
- **Do not:** push to a remote, deploy, create accounts or databases, send real email, spend money, or put a real secret anywhere. The owner does those from `docs/DEPLOY.md`, which you write. The site must build, run and pass its tests with **no** secret set.
- You may install the listed npm packages and Playwright's browsers, run local servers, and make local git commits.

## 0.2 Surviving interruptions

This is a long build and your context will be summarised or cut. So:

- First action: `git init` if needed, then copy this file to `docs/BUILD.md`.
- Keep `docs/PROGRESS.md`: the milestones of Part 19 as a checklist, the one in progress, the exact next step, and what is unverified. Update it with every commit.
- One commit for each finished step, in Conventional Commits form. A commit must pass `npm run verify` (from milestone 1 on).
- On resuming: read `docs/PROGRESS.md`, run `git status` and `git log --oneline -10`, finish or stash what was half done, run `npm run verify`, continue.

## 0.3 Unpack the data

Appendix A holds files that must exist exactly as given. Never retype them. Save this as `scripts/unpack.mjs` and run `node scripts/unpack.mjs docs/BUILD.md`:

```js
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const text = readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
const blocks = [...text.matchAll(/^#### FILE: (\S+)\n~~~~~\w*\n([\s\S]*?)\n~~~~~$/gm)];
for (const [, path, body] of blocks) {
  if (existsSync(path)) {
    console.log(`kept   ${path}`);
    continue;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${body}\n`);
  console.log(`wrote  ${path}`);
}
console.log(`${blocks.length} files`);
```

It must report **20 files**. After that, delete the script. These files are now the source; change them only where this document says so.

## 0.4 Standing rules file

Write a `CLAUDE.md` for later sessions, under 80 lines: the project in one line, the resume steps of 0.2, the architecture rules of Part 3, the content rule, the UX rules of 5.6, the code rules of 3.3, and "run `npm run verify` before each commit".

---

# Part 1. What it is

A portfolio for **Harshvardhan Singh**, a software engineer in Mumbai (embedded systems, data acquisition, web, AI). The public site is **one city**: a retro-futurist Art Deco metropolis in real-time 3D that the visitor flies through by scrolling, at night, dusk or day. Five stops tell who he is. Pages with the full detail open over the city without reloading. A private lab behind a login holds analytics, tools and unreleased projects.

**It must feel like** a film plate of a real place made by someone with taste, never like a WebGL demo or a template.

**The parts**

| Part | Route | Rendering |
| --- | --- | --- |
| The city, five stops | `/`, `/#about`, `/#projects`, `/#skills`, `/#contact` | static HTML + React app + 3D |
| Pages over the city | `/about`, `/experience`, `/skills`, `/projects`, `/projects/<slug>`, `/contact` | the same app |
| Small pages | `/privacy`, 404 | static, classic shell |
| Lab | `/lab/**` | on demand, behind a login |
| APIs | `/api/contact`, `/api/collect`, `/api/activity`, `/api/theme`, `/api/analytics/rollup` | on demand |
| Generated files | sitemap, robots, manifest, icons, link-preview images, résumé PDF | at build |

**Three promises that outrank any visual idea**

1. Everything a visitor needs can be read without WebGL, without JavaScript, with a keyboard, and with a screen reader.
2. On a phone the page can be read about a second after it is opened. The city comes later, on its own time.
3. No fact, number, employer or claim appears that is not in `content.yaml`.

---

# Part 2. Stack and tools

## 2.1 Decisions already made

| Concern | Choice |
| --- | --- |
| Framework | Astro 7, `output: 'static'`, `@astrojs/vercel` adapter; single routes opt out with `prerender = false` |
| Public interface | React 19, mounted by one script. No `@astrojs/react`, no client router on city pages |
| Lab, privacy, 404 | Astro components with `<ClientRouter />` |
| 3D | three.js 0.188: `WebGPURenderer` from `three/webgpu` with TSL node materials. It falls back to WebGL 2 by itself. Other small 3D pieces (map, helix, mast) use the plain `WebGLRenderer` or raw WebGL |
| Motion | GSAP (with SplitText), the Web Animations API; Lenis only in the classic shell |
| Styling | CSS custom properties and plain or scoped CSS. No CSS framework |
| Validation | zod 4 |
| Database | Neon Postgres over HTTP (`@neondatabase/serverless`), optional at run time |
| Email | Resend over `fetch`, no SDK |
| Tests | Vitest + jsdom, Playwright, axe, Lighthouse CI |
| Node | 22.23.4 or later; `.nvmrc` says 26 |

`package.json` in Appendix A has exact versions known to work together. Add no other dependency, except the one named in Part 18.

**No downloaded assets.** No models, textures, HDRIs, sounds or pictures from the web. Meshes are built in code, textures are generated, reflections come from the scene. Fonts come from the `@fontsource` packages.

## 2.2 Scripts

`package.json` names them all. What each must do:

- `verify`: tokens, `astro check`, ESLint, Prettier check, Vitest, build, header check. This is the gate for every commit.
- `build`: `astro build`, then `scripts/security-headers.ts` (Part 16).
- `preview`: `scripts/serve-build.ts`, a local server for `.vercel/output` that behaves as Vercel does: applies `config.json` routes and headers, serves `static/`, runs the bundled function through its `fetch(request)` handler, compresses text (brotli, gzip), answers `Range` requests for `.mp4`, keeps several `Set-Cookie` headers apart. `astro preview` cannot do this with the adapter.
- `tokens`: `src/design/tokens.json` to `src/design/generated/tokens.css` and `.ts`. Each file section has `primitive` values, never emitted, and `semantic` ones, each emitted as `--<group>-<key>`; `{color.cyan.400}` refers to section, then path in its primitives. The semantic group `dur` becomes 0 ms under reduced motion.
- `contrast`: a WCAG table for every text and background pair of the tokens; fails under AA.
- `surfaces`: writes the generated surface textures (9.8).
- `herald`: sculpts and writes the statue (9.5).
- `stills`, `mist`, `nameplate`: Part 6.
- `resume`: prints `docs/source/resume.html` to `public/resume.pdf` with Playwright's Chromium, A4, one page.
- `diagrams`: finds Mermaid fences in the projects' write-ups, renders each once through `npx @mermaid-js/mermaid-cli` to an SVG in `src/content/diagrams/` named by its hash, which is committed and inlined as a labelled figure. A build with a missing one fails and says so. No write-up has one yet, so this needs a test with a made-up fence.
- `github`: refreshes `src/content/activity.json` (10.2).
- `private`: lists which private settings are set, missing or too short, never a value.
- `lab-password`, `invite`: Part 12.
- `db:setup`, `db:sql`: Part 13.

TypeScript scripts run straight in Node (type stripping), so they use relative imports with `.ts` endings and no enums.

## 2.3 Astro and Vite configuration that matters

- `site` is `https://` + `profile.domain` from the content file. That one value feeds canonical links, sitemap, robots and cards.
- `env.schema`: every private setting (16.4) as an optional server secret, read at request time.
- `vite.build.assetsInlineLimit`: never inline `.js` or `.woff2`; the security policy forbids inline scripts without a hash and fonts from `data:`.
- `vite.build.cssTarget`: `['chrome111','edge111','firefox114','safari16.4','ios16.4']`. With no targets the minifier drops `-webkit-backdrop-filter`, which older Safari needs.
- `chunkSizeWarningLimit: 900`. Only three.js and the city engine may pass 500 KB, and both load after first paint.
- Sitemap: public pages only, no trailing slash, without lab, API, preview images, 404, privacy and projects that are not public.
- `adapter: vercel({ includeFiles })` with the files of `lab-builds/**`, so the gated route can read them.

---

# Part 3. Architecture

## 3.1 Layers, enforced by lint

```
src/
  content/   content.yaml (all words and facts), activity.json. Data only.
  design/    tokens.json, generated/, base styles for the classic shell
  core/      framework-free TypeScript: no astro, no react, no src/ui
    content/ schemas, selectors, the city adapter      seo/  contact/  lab/  flags.ts
    analytics/  profiles/  hours/  settings/  db/      ai/   behaviors/  motion/  nav/
    city/    routes, theme, quality, opening, type, place, menu geometry
      scene/   the 3D city: engine/ camera/ city/ marks/ life/ data/
      film/    the phone's recorded city (Part 18)
      about/ projects/ contact/   the small drawings of the pages
  ui/        thin adapters: city/ (React), layout/, components/, lab/ (Astro), lib/
  pages/     routes only
lab-builds/  static mini-sites shown inside the lab
tests/unit   tests/e2e   scripts/   docs/   public/
```

- `core` never imports `ui`, `astro` or `react`. Only `core/city/scene` and the three small 3D drawings import `three`. The ESLint file enforces the first rule; a unit test enforces the second.
- Whatever the page needs before the city is there (section list, scroll timeline, hues) lives in files with no three.js import, or the whole engine lands in the first bundle.
- Secrets are read in one file, `src/ui/lib/private.ts`, and passed into `core` as arguments. `core` reads no environment, cookie or file.
- Time, randomness and `fetch` are passed in wherever a unit test needs them.

## 3.2 Aliases

`@core/*`, `@ui/*`, `@content/*`, `@design/*`, `@lab/*` to the folders under `src/`.

## 3.3 Code rules

- TypeScript strict. No `any` without a `// reason:` comment. In TSL code use one shared `type N = any` with that comment.
- Files under about 300 lines, named exports, comments that say why.
- Everything that is made is disposed: geometries, materials, textures, render targets, listeners, observers, workers.
- All scene randomness comes from one seeded generator (mulberry32) with named forks, so the city is the same on every visit and changing one block leaves the others alone.
- Classic shell and lab: no hard-coded colour, duration, z-index or font size; use tokens. The city and its pages use the custom properties of `theme.css`; 3D and canvas code may hold its own colours.

---

# Part 4. Content

## 4.1 One file

`src/content/content.yaml` (Appendix A) holds every word and fact. Its parts: `profile, socials, nav, city, experience, projects, skills, achievements, education, pages, flags`. Short interface labels (Back, Next, field names, menu words) are in components.

- A Vite plugin lets code import one part: `import x from '@content/content.yaml?part=profile'`. Importing the file without `?part=` is a build error: lab projects must never travel into a browser bundle with the flags.
- Projects are the one Astro collection, through a custom loader that reads the same file, because their `body` is Markdown.
- The whole file is checked against the zod schemas at build, at dev start and on each save. Every problem is reported at once as `line 349, projects > #1 > card > accent: must be #rrggbb in lower case`. In dev the last good version stays on screen; a build stops.

## 4.2 Schema rules

- Dates `YYYY-MM`; a period's `end` may be missing or `present`. Shown as `Mar 2025 — Sep 2026` in the city.
- Slugs, anchors and ids are kebab-case and unique. `order` and `card.accent` are unique among projects.
- `category` is from: embedded, hardware, pcb, perception, robotics, data, python, web, ai, agentic. Filters use embedded, data, web, ai.
- `visibility`: `public` (listed, indexed), `unlisted` (own page, `noindex`, not listed), `lab` (only under `/lab/projects/<slug>`).
- Every public project needs a `card`: name up to 20 characters, tagline up to 100, `visual` from board, lidar, lap, pipeline, site, signal, `demo` up to 80.
- `city.stats` has three entries; each `value` must be a metric of the role named in `from`, or the build fails. Tool belt and short names must be real skill names.
- `usedIn` and a role's `skills` must agree in both directions; `usedIn` names only public projects or role anchors. A unit test checks it.
- Every flag must be listed, and no other.
- Search titles are at most 65 characters with the name added, descriptions at most 165. A unit test checks it.

## 4.3 Owner questions

Paragraphs that start with `TODO(owner)` are questions to the owner. Keep them in the file. Rendered Markdown (the lab's project pages) shows them highlighted in dev, and in production a run of them becomes one quiet "Details coming soon." On the city's project pages they are left out, with any section that has nothing else. **Never answer one yourself.**

## 4.4 The adapter

`core/content/cityContent.ts` is a pure function from the parts to what the city reads. The layout prints the result as JSON in the page; the app reads it there. It holds identity, roles (newest first, with full sentences and with skills cut at their brackets), stats, credits, project cards, skill groups with and without the tool belt, helix names, copy, and document titles by path. The scene gets its own smaller shape: name, roles (each summary split into sentences), projects (name, tagline, tags, two results, colour) and skill groups.

---

# Part 5. Design language

## 5.1 The idea

**What the page adds looks made by whoever made the city's signs**: smoked glass, thin double lines, two cut corners, gold and cream. It says nothing the city already shows, and it stands clear of what each view is about.

## 5.2 Lettering

| Use | Face |
| --- | --- |
| Home headlines and figures | Archivo Variable, weight 900, width axis up to 125, tracking -0.035em |
| Everything else the home page adds | Instrument Sans Variable |
| The city's own signs; headings, buttons and names on the pages over it and in the menu | Federo (one weight: never faux bold, never under 18 px) |
| Text on those pages | IBM Plex Sans 300 to 600 |
| Dates, tags, small labels | IBM Plex Mono |
| Lab, privacy, 404 | Chakra Petch for headings, IBM Plex for the rest |

Load only the files used. Preload one heading face per page, and the text face where a first screen is served. Give fallback faces matching metrics so nothing shifts.

## 5.3 Colour

`src/ui/city/theme.css` (Appendix A) has the values for night, dusk and day. In it `.ui` is the home page's overlay and `.page` a page over the city: use those class names.

- **Gold `#eebf62`** is the accent: what is chosen, what can be pressed, accents of headings. Nothing else is gold. **Cream `#f7f4ee`** is text on plates. **Teal** is what is drawn on the pages (map, chart, helix). Teal `#8adfd6` may replace gold on the home page through `<html data-brand="teal">`; gold is the default.
- **Plates are dark at every time of day**, like the city's signs. Text outside plates follows the time of day: cream at night and dusk, dark ink by day.
- A project has its own `accent`; on the pages by day use a deeper mix of it. A role has a billboard hue: amber, cyan, rose, in order. A skill category has a tree hue: amber, cyan, green, violet, rose.
- Glows only in the dark. By day no text shadow and no glow.
- The lab, privacy and 404 pages are always dark and use `tokens.json`: near-black ground, cyan accent, magenta second accent.

## 5.4 Plate and button

`src/ui/city/sign/sign.css` (Appendix A) draws both. A plate (`.sign`): blurred smoked glass, an outer line, a second line 5 px inside, top left and bottom right corners cut by 14 px. A button (`.sign-action`): a small enamel plate, at least 44 px high, corners cut by 8 px, double line; its line lights on hover, it has a ring on `:focus-visible`, sinks 1 px when pressed, dims when disabled, and shows `progress` when busy. `--quiet` is an underlined word. `[aria-pressed=true]` is lit. `--tone` recolours either. The same component is a link where it leads somewhere and a button where it acts.

## 5.5 Motion

- Home headlines: each line fills its column (measured on a canvas, capped as a share of the window height) and opens from width 62 to 125 while it is uncovered from the left, 1.0 to 1.1 s, starting at 180 ms, each line 100 ms after the last.
- Words that act, once, as their section arrives: **stack** ("Things I've built": letters fall 1.35 em and land with weight, 48 ms apart), **wave** ("Say hello": one wave, 60 ms apart), **fast** (20x: shoots in leaning 30°, 8 px too far, settles, 620 ms), **count** (190+: counts up in 900 ms), **fewer** (40%: starts 1.67 times as tall and loses the difference, 1.5 s).
- Pages: headings rise letter by letter from behind their line's edge; paragraphs come in line by line; the story on About lights up word by word by itself in 2.6 s; large figures gather out of dots; project names print cell by cell; figures roll; the email address scrambles on hover.
- A real element always holds the whole text for screen readers; moving letters are `aria-hidden`.
- Each effect resets when its home section leaves and plays again on return; on pages it plays once.
- Easing `cubic-bezier(0.22, 1, 0.36, 1)` in the city; token eases elsewhere.

## 5.6 UX rules that always hold

- Text contrast 4.5:1, large text and controls 3:1, by night, dusk and day, **over the real picture**.
- Every control has hover, focus-visible, pressed, disabled and busy states where they apply.
- Touch targets at least 44 px. Form fields at least 16 px, or iOS zooms.
- Nothing shifts the layout, blocks input, or hides content from assistive technology.
- `prefers-reduced-motion`: no opening, flights become a cut through dark, no drift or sway, no acting words, `transition: none`. Everything stands in its finished state.
- Works at 360, 768, 1280 and 1920 px, in portrait and in a low window (a phone held sideways). "Narrow" everywhere means `(max-width: 760px), (max-aspect-ratio: 9/10)`.
- No sideways scrolling anywhere.

---

# Part 6. The document and first paint

`CityLayout.astro` is the document of every public city page. In order it sends:

1. Head: metadata (Part 15), icons, `theme-color`, one inline boot script, font preloads.
2. `<div id="city">` with the **mist**: a blurred image of the view in CSS, about 1 KB for each time of day and screen shape. This is the first paint.
3. On pages other than home, `/experience` and `/skills`: the **first screen**, the app's own React components rendered with `renderToString` at build into `<div id="first">`.
4. `<main id="plain">`: the same content as plain semantic HTML with links. It serves crawlers and readers without JavaScript, and shows by itself after 12 s if the app never starts.
5. The question about return visits (13.1), hidden until needed.
6. The content JSON, escaped so it cannot close its script tag.
7. The app's module script.

## 6.1 Time of day before the first paint

- Three moods: `night`, `dusk`, `day`. The page wears `data-theme="night|day"` and `data-mood`. Dusk wears the night theme.
- The order: the visitor's saved choice (`localStorage['hvs:theme']`), then the owner's saved default from `/api/theme`, then **night**. The HTML itself is night.
- The inline script applies a saved choice at once and asks nothing. With no choice it sets `data-theme-wait`, which hides the body with `visibility` (not opacity: Chrome never counts text first painted at opacity 0 as shown) on night's ground, asks `/api/theme`, and shows the page when the answer comes or after 800 ms. A late answer is ignored. The default is never written into storage, where it would pass for a choice.
- The function is authored in `core/city/theme.ts`, uses nothing but its arguments, and is inlined with `toString()`. The app awaits its promise, so the city is built once, for the right mood.

## 6.2 The opening

A first visit to `/` in a tab, without a section in the address and without reduced motion, begins in mist. The inline script marks it with `data-arrive`; `sessionStorage['hvs:arrived']` remembers it.

- The name stands in capitals, a word to a line, each as wide as the page allows (a word over 8 letters is cut in two on phones), sharing at most 74% of the height. It is faint at first and fills from the left as the city loads.
- When the city is there, or after 6.5 s, the letters turn to clear glass (700 ms) and the visitor flies through the stem of the **I**: the name grows 85 times (200 times on narrow screens) with an accelerating zoom, the mist lifts between 52% and 94% of the way, and the camera comes forward from 190 m behind its place. 2.7 s in all.
- If the city is not there yet, it opens onto the still picture, and the city fades in later without moving the visitor.
- Touch devices do not wait: the name fills in 0.2 s, the way through takes 0.9 s, and there is no Skip button.
- Any key, wheel, touch, click or Skip ends it at once. That key is spent and does nothing else; a lone modifier does nothing. Opening a page ends it for good.
- The server draws the name in the mist where the canvas will draw it, with its letters measured beforehand (`npm run nameplate`), so nothing jumps. A unit test fails if the name in the content has no measurement.

## 6.3 Handing over from the first screen

The app starts after the served screen has been painted (two frames and `document.fonts.ready`, at most 400 ms). It mounts with `flushSync`, removes the served screen when its own stands, and keeps the scroll position, the keyboard's place, and a button pressed too early, whose press it then performs. What was being read does not animate in again. A served form is `inert` until the app is there, or typed text would be lost.

Components that are server-rendered must load without a browser: wrap `matchMedia`, and read the content from `globalThis.siteContent`.

## 6.4 Stills

`public/stills/<section>-<mood>-<wide|tall>.webp`, 30 files, photographs of the finished scene at 1600x900 and 810x1440, under 270 KB each. They lie under the page while the city is being built and are the picture where there is no 3D. `npm run mist` makes the mist's CSS from them. Until the scene exists, use painted gradients in the mood's colours with the same names.

---

# Part 7. The city app

## 7.1 States

`html[data-city]` is `loading`, `ready` or `flat`.

- **loading**: the page can be read and scrolled over the still at once. The page's own scrolling moves the sections. Nothing waits for the city, on any device.
- **ready**: the city fades in over the still in 1.2 s and takes over scrolling from where the reader has got to.
- **flat**: no WebGL 2, no graphics card, an error, a lost context, or `?quality=off`. The five sections stand one under another over the still, as normal page scrolling, with all their content: role cards, project cards, skill lists, the open form. The engine and its files are never downloaded.

A tab in the background neither builds the city nor plays the opening until it is looked at.

## 7.2 Addresses

Every address is a real page on the server. Inside the app, moving between them uses the History API, so the city is built once.

- One `follow(href)` function handles all in-site links: a page, a project, or `/#contact`. Plain left clicks only; modified clicks stay the browser's.
- Closing a page goes back in history if the visitor came from the site, else to `/`. How far each page was scrolled is remembered for the visit. Going from project to project replaces the entry.
- `/#skills` opens at that stop. At rest the address names the stop with `replaceState`, so it adds no history. `#experience` is accepted for `#about`.
- A page opened by its address does not build the home page's sections until it is left. The open page is the one main landmark with the one `h1`; the home page behind it is `inert` or not made.
- `document.title` follows. `popstate` is dispatched on each move, and the analytics listens to it.

## 7.3 The five stops

On wide screens, each section after the first is **one plate in the lower left**, 330 to 392 px wide; Skills is a strip along the foot. The city shows the rest itself, and the same words stay in the page, visually hidden, for screen readers. On narrow screens the plates lie along the bottom.

| Stop | The city shows | The page adds |
| --- | --- | --- |
| **Hero** `#hero` | the skyline, the Herald, the waiting car | place, name (h1), role, tagline, "About me", "Fly the city", a scroll hint. Text at the left, at most 41vw or 600 px, clear of the Herald |
| **Experience** `#about` | the billboard with all roles | headline, the three figures (20x, 190+, 40%), "Full history" to `/experience` |
| **Projects** `#projects` | the car and five glass panels | headline, previous and next, the front project's name, "1 of 5", "Open project", "All projects" |
| **Skills** `#skills` | 34 neon signs on a tree | headline, All and the five categories as buttons in their colours, "All skills" to `/skills` |
| **Contact** `#contact` | a room high above the city | headline, email, GitHub, LinkedIn, résumé, "Write a message" |

- **Projects:** plate and panels follow each other. Turning them by button or arrow key is announced politely; when they move on by themselves (after 9 s) it is not. While the plate is hovered or focused the panels hold still. Clicking the front panel opens its project.
- **Skills:** choosing a category folds the other signs away, in the scene and by button alike. Clicking a sign chooses its category.
- **Contact:** "Write a message" opens the form as a pane in the window at the left, placed each frame by where the scene says that window is, held still while a field has the focus. It is one form, shut or open, so nothing typed is lost. Close, Escape, or leaving with nothing typed shuts it; focus goes into the form and back to the button. Typing while the city is being built opens it.

## 7.4 Around the sections

- **Header:** the owner's name (hidden while the hero says it large), which flies to the top, and the sky switch.
- **Rail** at the left: the five stops with numbers 01 to 05 on a shallow arc, a line that fills with the scroll, `aria-current`. Beside the open form it shows numbers only. On narrow screens it is gone.
- **Sky switch:** a small window with this city's skyline in SVG; sun and moons ride a wheel behind the towers. A round lens slides over it: left night, middle dusk, right day. A click goes on to the next of them; it can be dragged; arrow keys, Home and End step. It is a `role="slider"` with value text. The city changes when the lens is halfway. The choice is saved at once.
- **Menu**, on the city and on every page over it: "Menu" on a tab at the right edge. It is the city's metro, **Line 7**. The tab runs up and down the edge, then spills open into a dark glass panel, whose outline is one SVG path made from five numbers so GSAP only moves numbers, with two gold light trails following. Inside: an amber LED board ("Line 7 ▸ Projects"), a track with a stop for each station and a three-car train that runs to the one pointed at, a neon line drawing for each station, the stations as large links (Home, About with Experience and Skills, Projects, Contact), and the outside links. `aria-current` marks the place. It is a keyboard-usable set of real links, focus stays inside while open, Escape closes the menu before the page under it.
- **Status line** at the foot: frame rate, and invented weather ("SECTOR 7 · RAIN 94%" or "SECTOR 7 · CLEAR 24°"), `aria-hidden`.
- **Hover label** at the pointer on a landmark: its name and "Click to travel".
- After 5 s without any input, the rail, switch, status and play buttons fade away until the next touch.
- A polite live region says the name of the stop the city rests at.

## 7.5 Flying and photographing

Offered on wide windows with a fine pointer only, as "Fly the city" (F) and "Photo" (P). The page's sections step aside and `inert`; Escape or a button gives back exactly the place left.

- **Flight:** the visitor flies the lead car. W S A D or arrows, Space or E up, Shift or Q down, drag to steer, gamepad. Cruise 26 m/s, up to 145, reverse 46 after holding the brake 2 s. Heavy but forgiving: turning, climbing and speed are eased, the body banks, the chase camera trails, widens from 54° to 66° and pulls in at walls. It never enters a wall: collide three spheres of 1.7 m along the car in steps under 1 m against the buildings, and slide. A panel shows km/h, the controls (for 14 s) and the way back.
- **Limits:** a rounded rectangle 4,200 by 5,600 m around (0, -1006), from just above the road to 1,500 m. From 420 m before it, a honeycomb of orange light glows ahead, three arrows point home, and the panel says "Turn left", "Turn round", "Come down" or "Good, this way is home".
- **Gates:** five rings of light, 8.5 m in radius, open in flight near each landmark. Flying through one lands at its stop.
- **Photo mode:** a free camera outside walls. Lens 14 to 200 mm, focus (click to set), blur, tilt ±30°, rain 0 to 100%, "Hold the moment", hide everything (H), save a PNG named `city-<mood>-<time>.png`. From flight it returns to flight.
- **Hidden sensors:** five brass buoys with a blue light. Clicking or flying past one turns it gold and says "Sensor 2 of 5". Kept in `localStorage['hvs:sensors']`. The fifth earns a show: 20 s of drones that climb over the canyon, draw the initials HS, turn once and scatter.
- Clicking any neon sign makes it flare, stutter, spark and recover.

---

# Part 8. Scroll and flight

## 8.1 Timeline

The page's height is the timeline, in screens. Stops last 1.0, 1.3, 1.5, 1.3, 1.7; the flights between them 1.8, 2.2, 2.4, 2.6. The page is that sum plus one screen. A section's text fades out in the first 0.9 s of a flight and in during the last 1.6 s of the next. A stop rests 40% into its range, the first one at its start.

## 8.2 Moving

- **Wheel:** three notches, or two swipes on a touchpad, the same way and less than 1.2 s apart, fly to the next stop. One alone moves the page a little inside its stop and never out of it. Count notches, not pixels; count one touchpad swipe once, by `event.timeStamp`.
- **Finger:** one swipe is one stop, as soon as it has gone 40 px. Take such swipes from the browser with a non-passive `touchmove`, or its coasting ends the flight. Leave it taps, sideways swipes, pinches, a zoomed page, a pull down at the very top, dialogs, sliders, and any card with more text to show that way.
- **During a flight** further pushes the same way do nothing; the other way turns back along the same path.
- **Keys:** 1 to 5, arrows up and down, Page Up and Down, Space.
- The scroll bar works as on any page: the camera flies after it. A jump of more than 3.4 screens is a cut.
- **The next stop is reached by its whole flight. Backwards, or several stops away, is a cut** through dark (320 ms) to the last 3.6 s of that stop's own approach. Nobody flies backwards.
- A page left between two stops goes to the nearer after 0.7 s.
- Cards that scroll keep the wheel while they have more to show. Over a dialog the wheel is the dialog's.

## 8.3 Paths

`src/core/city/scene/data/paths.json` (Appendix A) has the four flights as keys: time in seconds, position in metres, what to look at (a point, or the way it is going some seconds ahead; left out, attention keeps moving between its neighbours), vertical field of view, and `shift`, which slides the subject sideways by that share of the frame, through the lens (`filmOffset`), so towers stay upright.

- Position is a smooth spline through the keys, eased at both ends; attention is smoothed in time; roll follows the turning a little. The same time always gives the same picture. End of one flight and start of the next are the same pose.
- `pace` is how many times faster than drawn each flight is flown: 1, 1, 1, 2. The last one takes 11.8 s.
- The rig adds what makes it feel held: a glide that carries on 0.3 to 3 m towards the subject after landing, handheld wander (0.5, 0.35, 0.03, 0.35, 0.02 m at the five stops), and damped pointer yaw and parallax.
- Tall screens: widen the lens to 1.42 times, at least 58° and at most 75°; raise the picture by 23 to 30% of its half height so the text has the lower part; drop the shift; at Skills stand 60 m further back, eased in over the end of the flight there.
- The lead car waits beside the first view, flies ahead of the camera on every flight, and turns away before each arrival.
- Report each frame to the page: place on the timeline, stop, text visibility, pointer lean (plates sway up to 6 px against it), and in page pixels where the front project panel and the contact window are.

---

# Part 9. The city in 3D

One unit is one metre, y is up, the canyon runs along z and the camera travels towards -z. The numbers here are what the flight paths were drawn around: **keep landmark places, sizes and clearances exactly**; how things look inside them is yours to do well.

## 9.1 Look

Art Deco grown to impossible size: setbacks, fins, sunbursts, copper domes, granite and limestone, brass trim, small tall windows. Warm light climbs from amber streets into cool blue air. The one cold, glowing thing is the Herald, a teal hologram that stands over the end of the canyon and can be seen from every stop. Rounded finned vehicles fly in lanes. It is lived in: steam, flags, washing, rain-stained stone, people.

Original designs only. No real brands, logos or car marques, and nothing copied from a film, game or series. Signs use invented names: VESPER, HALO BAR, COMET CLUB, MOONMILK, ZEPHYR, KAIROS, ARCADE, MERIDIA, RIOT RADIO, VELVET, LANTERN, ROOMS, DRIFT, TONIC, STARLINE, ORBIT AIR; in The Works PARTS, NOODLES, NIGHT SHIFT, SCRAP, REPAIRS, HOT BATHS, DYNAMO.

## 9.2 Plan

- **Canyon:** the straight avenue at x = 0. Building fronts at |x| = 90 for the first column of plots. The grid is 106 by 106 m, 17 columns to each side, rows from z = 1454 (row 13) to -3528 (row -34). Beyond |x| = 150 the grid bends into curving boulevards (up to 78 m in x and 96 m in z).
- **Four quarters**, mixing over several blocks so no border shows: the **canyon** in the middle; **The Works** east of x = 205 (industrial, always damp, cold light); **the Terraces** west of x = -205 (warm, tiled, stepped gardens); **Garden Heights** north of z = -640 (white and gold, planted). A third to a half of the plots hold guests from another quarter.
- Each plot has at most one tower and two or three low buildings (up to 122 m) that crowd the street. Tower heights follow slow waves, so the skyline has hills and valleys; none passes 550 m. Of ten random candidates take the design whose nearest twin is farthest away.
- **Clearance is a rule, not a hope.** Sample the four paths every 5 m. No generated building may come within 13 m beside or 15 m below the camera, nor rise into the wedge between each stop's eye and the lower edge of its subject. Cap heights by this function; below half its design height a tower is left out. A unit test walks every path against every building and landmark.
- Beyond the detailed city, silhouettes and rings of suburb lights run out into haze that closes completely before 9 km. Nothing is ever seen to end.

## 9.3 Building designs

Write a small modelling kit: chamfered and stepped boxes, lathes, arches, fins, ribs, cornices, lattice, domes, vaults, gardens, tanks, stairs. Every wall carries metres along and up it, its surface number and a seed, so windows fall in whole bays. Build each design once and instance it.

**Towers** (width x height in metres before scaling)

| Quarter | Designs |
| --- | --- |
| Canyon | sunburst crown 60x380 and 52x300; copper dome 56x340 and 46x250; streamline with rounded corners 62x260 and 50x330; organ pipes 62x420; chevron 64x340 and 58x240; sail 48x360 and 44x440; barrel vault 60x300; stacked drums 58x320 and 60x400; bullet 56x300; spire 56x400 |
| The Works | stepped pyramid 68x180; buttressed 60x270; armour plates 62x300; turbine 62x290; heap of boxes 58x250; steel cage 56x340; silos 66x210; wedge 58x260 |
| Terraces | great arch 72x330; planted cliff 62x250; sliding slabs 60x310; spiral ramp 58x300; courtyard 66x230; pagoda 56x340; tenement 60x220; market 64x260 |
| Heights | bud 60x330; twist 52x380; needle 66x460; lattice 60x340; waisted 58x290; pair 64x400; green hill 62x250; shell 62x300 |

**Low buildings:** flats, halls, cinemas, a station, hotels, warehouses, a substation, a school, a bathhouse, shouldered blocks; 34 to 104 m.

Each design comes in one to three stones. Towers that frame the first view are placed by hand near (-95, 930) dome, (-91, 811) sunburst, (-91, 706) spire, (96, 819) twist, (96, 706) lattice, (-91, 599) shell, (-91, 387) pagoda, (96, 387) waisted, (200, 930) bud. The **Ivory Tower**, white stone tapering to a gold needle with a garden terrace, 484 m, stands at (-165, 860).

Along the camera's route, within 320 m, buildings have real piers, reveals, cornices, roof plant, awnings and lit shopfronts. Farther off the same walls are painted in the shader, and window grids melt to their average before they are smaller than a pixel. No shimmer.

**Windows:** rooms behind glass with depth, lamps and blinds. At night about a third are lit, in believable stretches of a floor, 2700 to 4000 K. By day almost none.

**Weathering** has causes: streaks under ledges, soot in corners, splash at the base, rust under fixings, worn edges.

## 9.4 Moods

`moods.json` (Appendix A) has every value that changes: sun, sky, clouds, haze, street mist, lamps, share of lit windows, exposure, wetness, stars, rain, Herald. Colours are linear. A change of mood blends all of them over 2.5 s, except the sun's direction: its light sinks to nothing, it changes place unseen, and it rises again, or its shadows would sweep the whole city. Its shadow map is captured again then. **Night** has moonlight, rain over The Works and on the last room's window, searchlights and stars. **Dusk** has a low sun that rakes the upper floors and leaves the canyon to the street lamps. **Day** is clear with large clouds, lamps off, signs barely lit.

## 9.5 Landmarks

1. **The Herald** (hero): an original armoured, winged figure, one arm raised with a small ringed planet, 350 m tall, standing on a drum tower of 128 m width at (0, 640, -1500), facing the canyon. `npm run herald` sculpts it as a signed distance field (torso, head with helmet, layered feathers, pleated armour, staff arm), meshes it, and writes `public/scene/herald.bin`: quantised positions and normals, under 1 MB. It is drawn as light: once into depth only so near surfaces hide far ones, once as a rim-lit teal skin that never burns to white, once faintly as insides; fine scan lines and a rare dip. It holds back the sky behind it, or clouds turn it milky, and throws teal light into the haze and on nearby walls. By day it is a ghost. Around its feet, at y = 636 on a ring of 204 m radius, the **owner's name** in bent glass tubes 54 m high turns so it is always read from the visitor's side, lit letter by letter.
2. **Ledger Tower** (experience): a round tower of dark granite ribbed in bronze at (97, 600), 92 m across, 460 m high. Bent round it at y = 246, radius 47 m, hangs the **billboard**: one pane of see-through glass for each role, each 27.6 m wide round the curve and 43 m high, 1.5 m apart, framed in neon in its role's hue (amber, cyan, rose), under the word EXPERIENCE in glass tube 5.6 m high. A pane has dates, title, team, the summary sentence by sentence, and a small moving line picture (boards merging; channels recorded; cells evened out). It bends with the number of roles.
3. **The deck** (projects): an open workshop hung over Foundry Avenue at (260, 96, 120), 26 m square, under steel trusses, with a tool wall, benches, tyre rack, crane, trolley jack and crates. On a bronze-rimmed turntable, one turn in 90 s, stands the **E16**, a Formula Student electric race car at true scale: 2.95 m long, 1.55 m wheelbase, 0.235 m tyre radius, coral-red wrap with a white nose, carbon wings with real aerofoil sections (three elements in front, four behind), double wishbones, pushrods, slick tyres on three-spoke rims, roll hoops, sidepods, accumulator, harness, cable looms, race number E16, the owner's initials on the wing's end plates. Behind it on an arc of 6.4 m stand **one curved glass panel for each project**, 2.7 by 3.4 m: name, tagline, tags, two results, and below them a live line drawing by the card's `visual`: six layers of a board lifting apart; a LiDAR fan over a coned track; laps drawn over each other; cards moving through a board's columns; a web page assembling itself. The front panel stands straight behind the car as the visitor sees it. The arc turns by whole panels, by button, arrow key, drag or by itself.
4. **The Circuit Tree** (skills): a glass tower at (150, -760), 425 m high, whose white lattice is a circuit board grown into a tree: gold tracks with 45° corners and beads of light climbing them, black chips as balconies, gardens, lanterns, a canopy. On its branches hangs **one neon sign for each skill**, dark enamel in a bronze frame with letters in its category's hue. Signs hang four to a row, 47 and 91 m either side of the trunk, rows 11.3 m apart from y = 374 down, each category starting a new row. On the phone tier two to a row at 40 m, rows 9.4 m apart.
5. **The black tower and its room** (contact): glossy black glass wound round itself with threads of light up its edges, at (-323.5, -231), 583.5 m to its tip. One storey is a real room, origin (-310, 468, -245.5), 6.7 m high: glass from floor to ceiling on two sides in thin black frames, with bars towards the Herald at x = -5.45, -2.9, -0.35 and 2.15 at local z = -4.46, so the whole Herald stands in one pane and the form can hang in the pane from -2.9 to -0.35. Walnut kidney desk with three monitors (a data bus log, a firmware build, a LiDAR sweep, each labelled SIMULATION), keyboard, banker's lamp, a circuit board under a magnifier, a chair turned away as if someone just stood up, a rug, books, a bed with creased linen, plants, a poster for an airline that never was. The camera comes in through a glass leaf that draws aside, with one ripple through the picture. Rain beads and runs on the window at night, each drop showing the city upside down.
6. **The Boiler Cathedral** at (612, 130): a vaulted brick power hall that closes the view down Foundry Avenue, furnace light behind its great window, four steaming stacks.

Hovering a landmark brightens it and shows its label; a click flies there. Buildings in between block both.

## 9.6 Life

- **Traffic:** about 700 flying vehicles near the route in lanes at several heights, following each other, and thousands more as lamps on lanes in the distance, moved on the graphics card. Eleven original designs, all without wheels: Comet (ray-gun rocket), Razor (low folded wedge), Duster (open skiff with a caged fan), a chequered cab, Saucer (family disc), Monarch (finned cruiser), Mule (freight tug), a two-deck bus, Warden (patrol wedge), Hornet (one rider), and **Meteor**, the lead car: deep red and cream, long hood, bubble canopy, turbine on the back deck, twin round red tail lamps.
- **People:** about a thousand jointed walkers with their own height, build, coat, hat, bag, umbrella and gait, placed and moved on the graphics card along closed ways on pavements, bridges and platforms, so nobody meets, vanishes or walks through a wall.
- **Monorail** STARLINE down the canyon at about 36 m: six trains of four cars, three double platforms, 24 s running and 9 s standing.
- **Five sky bridges** across the canyon at (z, height): (-14, 64), (392, 212), (-298, 104), (-512, 42), (-725, 150).
- Three airships (ORBIT AIR, MERIDIA, KAIROS) on slow rounds at 720 to 800 m, gulls that beat and glide, searchlights at dusk and night, glass lifts climbing towers, about 50 neon signs with real tubes, eight invented posters, flags, banners, washing lines, steam from vents, wisps of cloud caught on the tallest crowns.
- Sensors at (38, 305, 990), (270.6, 97.1, 113.6), (-299.4, 464.6, -254.6), (0, 88, -298), (74, 968, -1468). Gates at (-44, 384, 1105), (22, 303, 668), (214, 106, 134), (92, 366, -700), (-262, 498, -236).

## 9.7 Picture

In this order: scene in linear HDR with motion vectors, into which height haze and street mist are already mixed; bounced light and contact shadow (half resolution), applied to the surface and not to the air in front of it; volumetric clouds and shafts of light; temporal upscaling; the sharp layer; camera motion blur; bloom (threshold 1.1, strength 0.32); exposure; vignette; ACES tone curve; a slight grade; fine grain.

- **The sharp layer:** billboard text, project panels and skill signs are drawn again after upscaling at every pixel of the screen, hidden where the city stands in front of them, with the same haze over them. Without it the words are mush. Far away the ordinary picture carries them.
- **Sun:** cascaded shadows near the camera plus one captured depth map of the whole static city.
- **Street light:** a coarse 3D grid of light gathered from lamps, shops and signs, sampled by walls, cars and people, so each sign colours what is near it.
- Haze is computed exactly along the ray for exponential height fog, tinted towards the sun.
- Reversed depth buffer. Near plane 0.3 m.

## 9.8 Surfaces

`npm run surfaces` writes twelve tileable materials as strips of 256, 512 and 1024 px squares to `public/scene/`: plaster, concrete, brushed metal, brick, asphalt, rust, bitumen, painted plaster, sandstone, small tiles, weathered planks, corrugated sheet. Red is tone, green roughness, blue height; make them from seeded layered noise, Voronoi cracks and masonry patterns, as lossless WebP, about 1 MB for the 512 set. Load a strip into a texture array with mipmaps. One table gives each of about 60 surfaces its two linear colours, layer, metres per tile, roughness, metalness, bump, joint size and streaks. Vary each at two scales so no tile shows.

## 9.9 Quality tiers

| | high | medium | low | phone |
| --- | --- | --- | --- | --- |
| Pixels shown, millions | 3.7 | 2.4 | 1.6 | 1.1 |
| Share drawn per side before upscaling | 0.67 | 0.62 | 0.58 | 0.67 |
| Bounced light | SSGI (GTAO without WebGPU) | GTAO | none | none |
| Shadow map, cascades, reach | 2048, 3, 540 m | 1536, 3, 420 m | 1024, 2, 260 m | 1024, 1, 120 m |
| Surfaces | 512, then 1024 | 512, then 1024 | 512 | 256 |
| Motion blur | yes | yes | no | no |
| Traffic, people, rain | 1 | 0.75 | 0.5 | 0.35 |
| Near detail | 320 m | 320 m | 320 m | 170 m, along the route only |
| Neon signs, vehicle models | all | all | all | 16, 4 |
| Stones to a design | all | all | all | one |

On the phone tier also: one paint shader for every vehicle, half the cars, all silhouettes in one band, no motion vectors for things that stand still, clear sheets drawn once, and nothing built that only free flight shows.

**Choosing:** no WebGL 2, or WebGL drawn in software: `off`. Touch only: `phone`. Data saver, a weak integrated card, 2 cores or 2 GB: `low`. 4 cores, 4 GB, reduced motion, or an entry-level card (such as RTX x050, GTX, Iris, Radeon integrated): `medium`. Else `high`. `?quality=high|medium|low|phone|off` overrides and is remembered in `localStorage['hvs:quality']`; `?quality=auto` forgets it.

**Governor:** judge the median of 45 frames. Over 19.5 ms, lower the resolution a step (1, 0.9, 0.8, 0.71, 0.62), and only at the bottom step down a tier, never to `off`. Under 17.4 ms for 9 s, go one step up; a step up that fails is not tried again for a minute. Ignore frames over 250 ms. A chosen tier is held.

## 9.10 Loading

- The engine is its own chunk, imported after the page can be read. Progress goes to the opening.
- A Web Worker plans the skyline and shapes the designs while files and fonts load. It imports no three.js and hands over plain arrays. If it is missing, fails or is late, the page does the same work through the same functions, with the same result.
- Build in slices that give the page a turn every 24 ms.
- The opening view first, with its shaders built and tried in hidden frames; then the rest of the route; then the other moods. The visit's own mood is lit first.
- `ready` only once the graphics card has finished the first picture (a fence on WebGL, `onSubmittedWorkDone` with a limit on WebGPU).
- Mark the stages for Part 13: engine, files, build, sky, shaders, draw.
- Draw nothing while a page fully covers the city, the tab is hidden, or nothing moves.

Budgets: files for the scene at most 4 MB on `high` and 1.5 MB on `phone`; under 500 draws in the main pass on `high`; 60 frames a second at 1440p on an RTX 3060 class card, 30 on a mid-range phone; the city on screen within 6 s on such a computer with an empty cache, and within 15 s on such a phone.

## 9.11 The engine's interface

```ts
createEngine(canvas, { tier, auto, mood, content, base, spacer, found }, callbacks, signal): Promise<EngineHandle>
// callbacks: progress(share, label) ready() frame({ T, opacities, active, shift, spot }) hover(h | null)
//   error(e) openProject(slug) sectionChange(id, i) play(info) found(n, which, all) timed(t) paced(fps)
// handle: scrollToSection(id) jumpTo(T) setMood(m, instant?) setCovered(on) setBack(metres)
//   projects { step(by) show(slug) front() listen(fn) }   skills { show(i | null) chosen listen(fn) }
//   fly() photo() leave()   lens { set(partial) save() }   stats() dispose()
```

It knows nothing of React. A lost context or any failure calls `error`, and the page goes to `flat`.

---

# Part 10. The pages over the city

Each is a scrolling `role="dialog"` over the live city. Behind the first screen the city moves under a light veil; further down the veil deepens and the city stops drawing. The bar has "Back to the city" and the sky switch; the menu stays. Escape closes. Focus goes to the back button unless the reader is already in a field. Every page but Contact ends with a strip: an invitation, email, GitHub, LinkedIn, résumé, Privacy, copyright. Contact has only the last two.

## 10.1 About, `/about`

1. **First screen:** the introduction as h1, the story below it lighting up word by word, links; beside them the activity chart on a plate.
2. **Map:** a 3D map that stays pinned while three turns of scrolling go India, Maharashtra, Mumbai and Navi Mumbai. The words change at once and the camera flies all the way each time. Regions are extruded blocks drawn in fine grain in teal; the two cities rise in gold with pins "where I study" and "where I live". A picker below steps through the places; a scale bar shows kilometres. Data: `map.json` (Appendix A): offsets from `home` in units of `grid` degrees, longitude first, flat pairs. Below the map, small, the credit the data's licence asks for: DataMeet boundaries (CC BY 4.0) and municipal wards (CC BY-SA 2.5 IN), simplified, with links to `https://github.com/datameet/maps` and `https://github.com/datameet/Municipal_Spatial_Data`. Without WebGL the three texts stand one under another.
3. **Experience:** the three figures; then the roles beside a tower drawn in SVG with a floor for each role and a small scene in each room. The lift goes to the role being read, whose floor lights in its hue. Each role has all its sentences and skills; on phones the work folds behind "What I did", open when the link names that role. Then awards and education.
4. **What I'm good at:** three strengths beside the **helix**: skills as beads on a double strand of about 20,000 grains, dragged to spin, with a picker by category that spreads that category out and lights its beads in its hue. WebGL, with a 2D canvas fallback. Names are real list items.
5. **Good to know:** a short text for each kind of reader. Then the invitation to write.

`/experience` shows only part 3 and `/skills` only part 4, each under its own h1; `/experience#daq` opens at that role. Heavy parts mount when they are a screen away and fail quietly.

## 10.2 The activity chart

A year in grains: a cluster for each day, denser and brighter the busier, in two half years when narrow. A picker chooses the month, another the category; pointing at a day or using arrow keys names it. It shows public GitHub contributions, and merges hours the owner recorded in the lab (13.4): kinds appear once they have a value, "All hours" when there are two or more. The heading follows ("Where my time goes", or "My GitHub, day by day").

`npm run github` reads the public contribution calendar of the user in `socials` from `https://github.com/users/<name>/contributions`, checks that days and sum agree, and writes the last twelve months to `src/content/activity.json`. Run it once in the build. If it fails, write `{ "from": null, "to": null, "days": [] }`, let the plate say "Activity is not available right now", and list it in the report. Never make up days.

## 10.3 Projects, `/projects`

The projects as screens round the inside of a curved room, drawn column by column on one 2D canvas, the middle one live with its project's drawing. Move by wheel, drag, arrow keys or buttons; with five or more it goes round for all but the wheel, which gives the page back at the ends. Filters by field (All, Embedded, Data, Web, AI, with counts) and a Wall or Grid switch, both kept for the visit. The canvas is hidden from assistive technology; beside it is a real link to each project. Below: "Want to know who built them?" and a button to About.

## 10.4 A project, `/projects/<slug>`

Its live screen and story on the left, facts pinned on the right: position ("1 of 5"), title, tagline, role, field, built with, link out. Results stand on plates lined in the project's colour. Then the sections that have content, and the next project as a large link. From the wall the chosen screen grows into this one; from the city the page opens out of the front panel and closes back into it. Previous and Next keep the keyboard's place.

## 10.5 Contact, `/contact`

Words, email, links and place; the form on a plate; between them a small **radio mast** in 3D with four sections, one for each field. A section stands twisted and dark until its field is right, then turns true and lights gold; typing sends a pulse up it; a refused field flashes red; a sent message goes out as beams and rings. Without WebGL the layout is the same without it.

## 10.6 The small pages

`/privacy` prints `pages.privacy` and holds the switch for return visits. The 404 page prints `pages.notFound`. Both use the classic shell: header with the monogram HVS, nav from `nav`, footer; short boot loader (stroke-drawn monogram, at least 1.2 s, at most 6 s from navigation start, skippable, once per session, gone at once if its script is late); page transitions with a scanline wipe; optional custom cursor on fine pointers; skip link; toasts.

---

# Part 11. Contact form

One set of rules in `core/contact/schema.ts` serves browser and server.

| Field | Rule |
| --- | --- |
| name | 2 to 80 characters, one line (it goes into a mail header) |
| email | valid, at most 254 |
| subject | job, collaboration or other; label "About" |
| message | 20 to 4000 characters |

- **Browser:** a field is checked when it loses focus, and while typing only once it was wrong. Submitting focuses the first wrong field. Errors are tied by `aria-describedby`. Button: Transmit, Sending…, Message sent, Try again. Whatever fails, the message stays, with a `mailto:` link that carries it.
- **Bots:** a hidden `website` field, and a form sent in under 3 s. The server answers those with a quiet success and sends nothing. The browser waits out the 3 s for people with autofill.
- **`POST /api/contact`:** limit 5 in 10 minutes for each address (sliding window in memory, bounded), then validation, then sending. Answers are typed JSON: 200, 400 `bad_request`, 422 `invalid` with fields, 429 `rate_limited` with `Retry-After`, 503 `unavailable`, 500 `send_failed`, each failure with the `mailto`. Never a provider's error or a setting.
- **Sending:** with `RESEND_API_KEY` and `CONTACT_TO_EMAIL`, Resend, `reply_to` the visitor, 8 s limit, sender `CONTACT_FROM_EMAIL` or Resend's test sender. Without them: logged in dev, 503 in production. `CONTACT_PROVIDER=console` is for the browser tests only.
- A sent message is counted in the analytics; nothing of it is stored.

---

# Part 12. The lab

Private pages under `/lab`, rendered on demand, always dark, never indexed.

## 12.1 The gate

`src/middleware.ts` with its rules in `core/lab/gate.ts`:

- Everything at or under `/lab` needs a valid `lab_session` whose scope covers the path, except login, invite, logout and the Google routes. Others go to `/lab/login?next=…`.
- Every lab response carries `X-Robots-Tag: noindex, nofollow`, `Cache-Control: private, no-store`, `Referrer-Policy: no-referrer`.
- **It fails closed:** without a `LAB_SECRET` of 32 or more characters, 503. A lab page that is prerendered stops the build. Letter-case variants such as `/LAB/ui` answer 404. Encoded dots or slashes are refused.
- `next` is only ever a plain path under `/lab`.

## 12.2 Sessions, passwords, invites

- A token is `base64url(claims).base64url(HMAC-SHA-256)`, Web Crypto only. Claims: type (`s` or `i`), issued, expires, scope (paths under `/lab`), how the owner signed in. Check the signature before parsing, then type, times, scope. Sessions last at most 7 days, invites 30. Cookie: `HttpOnly; Secure; SameSite=Lax; Path=/lab`.
- **Login:** user ID and password against `LAB_USER` and `LAB_PASSWORD_HASH`, a PBKDF2-SHA-256 hash (600,000 rounds, 16-byte salt) written `pbkdf2-sha256$rounds$salt$hash`, made by `npm run lab-password`, which asks twice without echo. Both parts are always checked, in constant time. 5 tries in 15 minutes for each address, one message for every failure. A plain form that works without JavaScript; cross-site posts are refused.
- **Google**, shown only when its three settings are there: authorization code with PKCE and nonce over plain `fetch`, state in a signed 10-minute cookie, ID token claims checked (issuer, audience, expiry, nonce, verified email), and only `LAB_GOOGLE_EMAIL` gets in.
- **Invites:** `npm run invite -- --days 7 --scope /lab/projects/x` prints a link. Opening it swaps the token for a session of that scope and redirects at once, so the token leaves the address. Guests see a slim bar and no menu. Never minted over HTTP.

## 12.3 The look

A dot grid with two slow drifting orbs of light; frosted cards whose rims light under the pointer and tilt a little; Chakra Petch figures; charts made of dots. A left menu, hideable (remembered in a cookie the server reads, so nothing jumps), folding behind a Menu button on phones. All of it in tokens; cyan accent, amber on the analytics' health side.

## 12.4 Pages

| Page | What it does |
| --- | --- |
| `/lab` | lab projects, tools, the feature-flag panel, sign out |
| `/lab/analytics` | Part 13 |
| `/lab/profiles`, `/lab/hours` | 13.3, 13.4 |
| `/lab/ui` | every classic component, variant and state; the owner's control for the site's default time of day |
| `/lab/embed` | how a sub-project mounts: an Astro component, or a static build in a sandboxed frame |
| `/lab/projects/<slug>` | write-ups of `visibility: lab` projects |
| `/lab/builds/<name>/…` | files of `lab-builds/`, served through the gate, plain path segments only, known file types only. Include a small `hello` sample |

## 12.5 Classic components and behaviours

For the lab and small pages: Button (primary, ghost, HUD, danger, link; three sizes; per-instance token overrides), Card, Tag, Link, Input, Textarea, Select, FormField, Modal, Toast, Tooltip, Icon sprite, Heading, Text, Stat, Section, Container, Prose.

Interactive extras are **behaviours**: `export const name; export function attach(el, opts): () => void`, attached by `data-behavior="magnetic ripple"` with JSON options in `data-behavior-opts`, found by one initialiser, cleaned up on page swaps. Write: magnetic, ripple, reveal, scramble, glitch (at most 3 flashes a second), tilt, counter, parallax, cursorLabel, sound (synthesised blips, off by default) with soundToggle, tooltip, modal, scrollTo, glassLight, modeSwap, reorder, viewSelect.

---

# Part 13. Analytics, profiles, hours, settings

All optional. Without `DATABASE_URL` nothing is counted, public endpoints answer empty, and each lab page says in one line that it isn't set up. The tables are in `src/core/db/schema.ts` (Appendix A); keep them exactly, since an existing database uses them. `db:setup` creates them and can be run twice; `db:sql` prints them for Neon's SQL editor.

## 13.1 Collecting

- **Privacy comes first.** Never stored: IP address, user agent, names, emails, form contents, full referrers, query strings, error messages. With Do Not Track or Global Privacy Control nothing is sent and nothing is asked. Never inside `/lab`, nor from the owner's browser: opening the lab sets `localStorage['hvs-owner']`, and a switch there undoes it.
- **Return visits** only after Accept on a small sign, "Count my return visits? Accept, Decline, Privacy", both answers looking alike. Accept keeps a random ID (`hvs-visitor`); the server stores only its SHA-256. Decline deletes it. The choice is in `hvs-analytics-consent`. Hashes are forgotten a year after last seen. `/privacy` must stay true to the code.
- The browser batches events and posts them with `sendBeacon` as plain text: `view` (path, window size, screen width, referrer, first of the visit, UTM tags), `leave` (visible time, INP, CLS, scroll share), `click` (place as shares), `speed` (TTFB, LCP), `act` (resume, email, linkedin, github, demo, repo, out; the kind only, never the address; an element may name its own with `data-track`), `error` (`notfound` or `js`, once each per view), `city` (loading stages and frame rate, or that the visitor left first).
- **`POST /api/collect`:** bots get 204; at most 16 KB, 50 events, 60 batches a minute for each address, 20,000 events a day (the rest counted as dropped). A batch is taken whole or refused. Events must belong to a known view. Only real pages count, except views the 404 page marks. The server adds time, country and continent (`x-vercel-ip-country`), and device class; it cuts the referrer to its host and the screen to laptop or large (from 1920 px). It never breaks a page.
- `astro dev` never writes, unless `ANALYTICS_IN_DEV=1`.

## 13.2 Keeping and showing

- **Summaries:** a finished ISO week (UTC, 15 minutes of grace) becomes one JSON summary, and its raw events are deleted **in the same SQL statement**. A finished month merges its weeks the same way (a week belongs to the month of its Thursday). Every figure adds up across periods; loading times are histograms with 24 buckets to each power of ten from 10 ms, whose edges never change. Reading an older summary fills what it lacks.
- The job runs daily at 03:00 UTC through `/api/analytics/rollup` (Bearer `CRON_SECRET`, else 401), refreshes profiles first, and runs again whenever the lab's page is opened. Running it twice changes nothing.
- **Dashboard** `/lab/analytics`, ranges 7, 30, 90 days and all, two sides behind a switch that also works without JavaScript:
  - **Audience:** visits graph with its own period (7 days, 5 weeks, 6 months), "What stands out" (fixed rules in plain words, from 10 visits up), conversions, sources (one channel for each visit: a UTM tag wins, then the referrer, else direct), engagement (10 s or more on screen), devices, landing pages, countries.
  - **Site health:** Core Web Vitals gauge (LCP 2.5 and 4 s, INP 200 and 500 ms, CLS 0.1 and 0.25), missing pages and script errors, come-back by week, scroll depth, projects, pages (most or least visited, with those nobody opened), referrers, speed by region and page, what the city spends its loading time on, and a click map: a grid of 20 by 50 over a frame of the page.
  - Cards can be dragged or moved with arrow keys; the order is kept in a cookie the server reads. Refresh, and CSV export with cells made safe against formulas. A figure not recorded is "–", never 0. `?sample=1` shows labelled made-up data in dev only.

## 13.3 Profiles, `/lab/profiles`

The owner's numbers over time: GitHub (REST plus the public calendar; optional `GITHUB_TOKEN`), LeetCode (unofficial GraphQL), Stack Overflow, Codeforces, dev.to, or by hand with up to 8 named numbers. One snapshot for each UTC day. Cards show the latest, the change over 7 days and a 90-day line. A reader that fails says why in a few words, and never stops the others. The first visit adds GitHub `hrsin`, LeetCode `hrsin` and LinkedIn by hand, once ever.

## 13.4 Hours, `/lab/hours`

Hours for each kind and day in quarter hours, at most 24 a day, from 2020 to today in `Asia/Kolkata`. An empty box is "not recorded". Up to 12 kinds; five are added once ever: Coding, Gaming, YouTube, Socials, Relaxing. The ids `github`, `all` and `date` are reserved. `GET /api/activity` serves the last 366 days, cached at the edge for 10 minutes, for the public chart.

## 13.5 The default time of day

`/lab/ui` saves day or night for visitors who have not chosen (owner's session only, `POST /lab/theme`). `GET /api/theme` answers `{ theme: 'day' | 'night' | null }`, cached at the edge for 60 s.

---

# Part 14. Feature flags and the AI terminal

- Flags: defaults in `content.yaml`, overridden at build by `PUBLIC_FLAG_<UPPER_SNAKE>`, overridden for the owner alone by a `lab_flags` cookie that counts only with a valid session. The lab panel shows each flag's value and source and can preview it.
- `aiChat` turns on "Ask my portfolio" on the classic shell: a floating terminal (button or `/`), streaming, with Stop and Clear, a `role="log"`, full-screen on phones, links built as DOM nodes and never as HTML. Its client is an interface with a mock behind it that streams a canned reply and names matching pages from the content. Off by default: then no markup and no script is sent.
- `sceneThemeSwitcher`, `soundFx`, `labTeaser`, `webgpu` and `gyro` are reserved: listed, shown in the panel as reserved, read by nothing.
- Write `docs/FUTURE_AI.md`, one page: how a real answer service would replace the mock.

---

# Part 15. Search and sharing

- One source for each page's metadata, from `pages.search`: title `<Page> · Harshvardhan Singh` (home: name, short role, city), description, canonical without trailing slash, Open Graph and Twitter tags.
- **Preview images** at build, 1200x630 PNG for each page and project, with satori and sharp: dark glass, gold double line, eyebrow, title, up to four tags, domain.
- **Structured data:** `Person` and `WebSite` on home, `ProfilePage` about that person on About, `CreativeWork` on each public project. Only what the content says: `award: true` entries as awards; the college as `affiliation`, not `alumniOf`, since the degree is unfinished; no image, as there is none.
- Icons from the monogram: SVG, ICO (16, 32, 48), Apple touch, manifest icons with a maskable one.
- `robots.txt` allows all but `/lab` and `/api/` and names the sitemap. Unlisted projects, lab, 404 and privacy are kept out as Part 2.3 says; unlisted, lab and 404 send `noindex`.

---

# Part 16. Security

## 16.1 Headers

`vercel.json` (Appendix A) is the single source of the headers. `scripts/security-headers.ts` runs after each build: it copies them into `.vercel/output/config.json` as leading `continue` routes, and **fails if a built page has an inline script whose SHA-256 is not in the policy's `script-src`**. With `--write` it puts the current hashes into `vercel.json`; use that after changing an inline script, and look at the diff.

## 16.2 Content security policy

Own origin only. `'wasm-unsafe-eval'` but never `'unsafe-eval'`; `blob:` for workers; `data:` and `blob:` for images, media and connections; `'unsafe-inline'` for styles only, since components set custom properties. No third-party origin at all. Turn off zod's JIT (`z.config({ jitless: true })` in `core/zod.ts`, the only place that imports zod), as its probe trips the policy.

## 16.3 Everywhere

Validate on the server whatever the browser checked. Build DOM from nodes, not strings. External links: `target="_blank" rel="noreferrer"`. No secret, address or raw error in a log or answer.

## 16.4 Private settings

`.env.example` (Appendix A) lists them; `.env.local` holds real ones and is ignored by git. All are optional to the build. A unit test fails if a tracked text file holds a `+91` phone number, a private key or a filled `.env` file.

---

# Part 17. Tests and budgets

## 17.1 Unit

Every rule in `core`: schemas and content integrity, adapter, routes, theme order, quality choice, governor, scroll and flight timeline, clearance of the paths, opening timing, spots, contact, tokens and gate, password hash, Google claims, flags, events, summaries, rollup, periods, histograms, profiles, hours, behaviours with cleanup, metadata, header script, and the worker's result equal to the page's.

## 17.2 Browser

Against the production build on port 4322, with `CONTACT_PROVIDER=console` and test-only lab secrets. Projects: Chromium, Firefox, WebKit, iPhone 14, Pixel 7. Most tests run with the city off, so workers do not starve each other in software rendering.

Cover at least: each route answers with one h1 and its own content; no sideways overflow at the four widths; no console error and no policy violation; pages open and close without a reload, and back works; no JavaScript; first screen handed over with focus, scroll and early press kept; mood order with a saved, slow and failing answer; menu by keyboard; form errors, success, failure and honeypot; wall by button, key, drag and wheel; map, chart and helix; gate, login, invites and flags; privacy signals; sitemap, metadata, structured data and icons; axe on every page in two moods and with menu, form errors and terminal open.

With the city on: it builds; a link to a stop starts there; three notches fly and two do not; one swipe is one stop; the plates stay clear of the front panel and the Herald; the contact pane opens in the window and keeps what was typed; flight and photo mode give the page back; a lost context leaves a readable page; without a graphics card nothing of the engine is downloaded.

**Contrast over the picture:** record each text run's box, colour and need; hide the text; screenshot; compare with the pixels behind; keep the 5th percentile. Every page, night and day, 1440 and 390 px, on the still version.

## 17.3 Budgets, as Lighthouse CI assertions

Median of three runs on `/`, `/projects`, `/projects/six-layer-ecu` and `/contact`, phone and desktop: performance at least 0.85, accessibility and best practices 0.95, SEO 1.0, LCP at most 2.5 s, CLS at most 0.05, no console errors; total blocking time over 300 ms warns. First script at most 150 KB compressed before the 3D.

## 17.4 CI

`.github/workflows/ci.yml` (Appendix A): verify, then browser tests (Chromium on pull requests, all five on `main`), and Lighthouse on Vercel's preview.

---

# Part 18. The phone's film

A recording can stand in for the live city on phones held upright: ready in about 2 s, no engine, no shaders. Build it last. The site must be complete without it.

- `core/city/film/` has the engine's interface (with `film: true`) and its scroll logic, and drives a muted, inline `<video>`: at a stop the film plays that stop once and holds; a flight plays its part at its pace, a little faster or slower to stay with the scroll, and seeks when over 1.6 s behind. It cannot be tapped or turned, so category buttons are hidden and the plate alone changes projects. If the film fails, use the live city.
- Used only where the tier is `phone`, the window is narrower than 0.8 of its height, the build has `PUBLIC_CITY_FILM=1`, and the file answers. `?film=off` shows the live city.
- **Making it:** `npm run film:record -- <folder>` draws the scene frame by frame (stops of 4, 3.5, 4.5, 3.5 and 4.5 s and the flights between, at 60 a second) in a browser with a graphics card, encoded there with WebCodecs. Two sizes for each mood: HEVC 1080x1920 at about 3.3 Mbps with a key frame each second, and H.264 720x1280. You may add `mediabunny` as a dev dependency to write the MP4 files.
- **Serving it:** the files are too large for git, so `public/city-video/` is ignored. `scripts/city-films.ts` runs before the build on Vercel: it reads `city-films.json` (release address and the six SHA-256 sums), downloads and checks them, and exits non-zero if the file is missing or anything is off. Then the build goes on with the live city. Do not write `city-films.json`: publishing the films is the owner's step; describe it in `DEPLOY.md`.

If this machine cannot record, write the code, test its timing in unit tests, and say in the report that no film was made.

---

# Part 19. Order of work

Finish each milestone, with its proof, before the next. Keep the site running throughout.

| # | Milestone | Proof |
| --- | --- | --- |
| 1 | Tools: unpack, install, configs, aliases, lint guard, tokens, empty routes, `verify`, CI file | `verify` passes; a planted `react` import in `core` fails lint |
| 2 | Content: schemas, plugin, loader, adapter, integrity tests | a broken field is reported with its line |
| 3 | Classic shell, components, behaviours, 404, privacy | axe clean; works without JS |
| 4 | City page without 3D: layout, mist, boot scripts, plain page, app, sections, routes, menu, sky switch, flat state, signs | every fact readable at 360 and 1440, three moods, keyboard only |
| 5 | Pages: About (map, chart, tower, helix), Projects, project pages, Contact and its mast; first screens | browser tests pass; LCP under 2.5 s on the phone profile |
| 6 | Contact endpoint, metadata, preview images, icons, résumé PDF, headers, local server | header test, form tests |
| 7 | Lab: gate, login, invites, Google, pages, flags, terminal | gate tests, including those that must be refused |
| 8 | Analytics, profiles, hours, settings, dashboard | tests with an in-memory store and one that runs the SQL shapes; sample dashboard looked at |
| 9 | Scene I: renderer, paths, scroll, plan, kit, designs, surfaces, sky, haze, moods | no building in the way anywhere on the route |
| 10 | Scene II: the five landmarks and the Herald, sharp words, hover and click | each stop looked at in three moods |
| 11 | Scene III: traffic, people, monorail, airships, signs, rain, steam | flights looked at every second |
| 12 | Picture: bounced light, upscaling, bloom, grade; tiers, governor, worker, loading stages | measured times for each tier |
| 13 | Opening, stills, mist, nameplate; plates placed by the scene | first visit filmed on both shapes |
| 14 | Flight, photo mode, gates, limits, sensors, drones | a route flown into walls does not pass through |
| 15 | Phone film | Part 18 |
| 16 | Hardening: whole test matrix, axe, contrast, Lighthouse, disposal, slow network, no network | Part 20 |
| 17 | Documents and final report | Part 21 |

**Milestones 4 to 8 alone are a complete, shippable site.** So if you must stop, it is after a milestone, never in the middle of the scene.

## 19.1 Look at your work

From milestone 4 on, take screenshots and look at them: 1440x900 and 390x844, night, dusk and day. For the scene also every second of each flight. A debug address helps: `?at=<timeline>&mood=<mood>&quality=<tier>&ui=0`, in dev only.

Ask each time: would it pass as a photograph at thumbnail size? Does anything float, repeat, intersect, shimmer or look like bare plastic? Can I tell how big things are? Do the words read at once? Is the page's plate clear of the subject? Fix the worst three things, then go on. Spend most of the scene's time on the five stops: that is where people stand.

## 19.2 Without a graphics card

Playwright's Chromium draws WebGL in software with `--use-angle=swiftshader --enable-unsafe-swiftshader`, slowly: allow minutes, small sizes and `?quality=low` or `phone`, which skips the software check. That is enough to check geometry, paths, colours and stills. On Windows with a card use `--use-angle=d3d11 --ignore-gpu-blocklist --enable-gpu`. Say in the report which one the stills and timings came from.

---

# Part 20. Done means

- [ ] `npm run verify` passes from a clean clone with no `.env.local`.
- [ ] Browser tests pass on all five projects, or each one that could not run here is named with its reason.
- [ ] Lighthouse budgets hold on phone and desktop.
- [ ] Every route in Part 1 works by address, by link, by back button, without JavaScript and without WebGL.
- [ ] Each stop, page and menu has been looked at in three moods at 360, 768, 1280 and 1920 px.
- [ ] No text under its contrast; no control without its states; nothing reachable by mouse alone except free flight's extras.
- [ ] No building, sign or vehicle comes through the camera on any flight.
- [ ] Every public fact of the content file is on the site, and no other claim is.
- [ ] No console error, no policy violation, no request to another origin.
- [ ] Mounting and disposing the city five times leaks no context and no listener.
- [ ] No secret, phone number or personal path in the repository.
- [ ] No placeholder, lorem ipsum, dead link, unused file or `TODO` other than the owner's.

## 20.1 Mistakes others made here

Each cost days. Do not repeat them.

1. **Shader count is loading time.** Choosing looks with a uniform in one large shader, changing the number of lights, or hiding a light instead of setting it to 0, multiplies programs. Fix looks when compiling; keep the light count constant.
2. `compileAsync` must run for the render target that will really be drawn to, or the work is done again in view.
3. WebGL 2 finishes a shader only at its first draw. Draw everything once, hidden, and wait on a fence before saying ready.
4. In three.js 0.188 WebGPU render bundles run at the end of their pass, so recorded buildings paint over steam and glass. Draw transparent things in a later pass, or run bundles in order. Check after any update.
5. SSGI on the WebGL 2 fallback leaves grain that never settles: use GTAO there.
6. The upscaler's input must be rendered at its own size, or its history never lines up. Additive light must not write normals or motion.
7. Traffic placed on the processor costs more than drawing it: use tables and instancing.
8. Words in the scene need the sharp layer and distance-field letters. A canvas texture alone is unreadable after upscaling.
9. Phones need a smaller city, not only a smaller picture: fewer materials, meshes and draws.
10. A loading screen hides a page that could be read. There is none on city pages.
11. Glow text, white frosted cards and neon outlines looked foreign beside the city. Plates and gold only.
12. The brightest streets lie behind the hero's text on phones. Put a veil behind it and measure contrast there.
13. A page over the city needs its own scroller. Take the wheel from the city while it is open, and give it back.
14. `renderToString` output and the app must agree on fonts and sizes, or text jumps at the handover.
15. Safari: no video without `Range` support; `Secure` cookies are dropped on `http://localhost`, so lab browser tests skip WebKit; use `transition: none` for reduced motion, never 0.001 ms.
16. Opening a page must not take the focus from a field somebody is already typing in.
17. Dev servers read `.env.local`, which may hold the live database. Hence the rule in 13.1.

---

# Part 21. Documents and final report

Write, short and tested by following them once:

- `README.md`: what it is, requirements, scripts, structure. `src/content/README.md`: every field of the content file.
- `docs/HANDBOOK.md`: recipes for the owner: add, edit or hide a project; add a role or skill; change colours, words, the default flag values; update the résumé (`docs/source/resume.html`, then `npm run resume`); send an invite; tag links with UTM; what to do when CI fails.
- `docs/DEPLOY.md`: step by step for Vercel: import the repository (framework Astro, build command left to `vercel.json`), settings with what each is for, Resend, lab login, Google keys, Neon and the daily job, preview protection for Lighthouse, checking a deploy with `curl`, rolling back, publishing films, moving to an own domain.
- `docs/SCENE.md`: a map of the engine and how to change it. `docs/DECISIONS.md`: what you chose and why.

End with a report, plain and short:

1. What was built, by milestone.
2. The results of verify, browser tests and Lighthouse, with numbers and the machine they ran on.
3. What was not done or could not be checked, and why.
4. What the owner does next, in order, with exact commands and links into `DEPLOY.md`.

Say nothing works that you have not seen working.

---

# Appendix A. Files to unpack

Boundary data in `map.json` is simplified from [DataMeet](https://github.com/datameet) (CC BY 4.0; municipal wards CC BY-SA 2.5 IN). Everything else is the owner's own.

#### FILE: package.json
~~~~~json
{
  "name": "code-hvs",
  "type": "module",
  "version": "0.0.1",
  "private": true,
  "engines": {
    "node": ">=22.23.4"
  },
  "scripts": {
    "dev": "astro dev",
    "predev": "npm run tokens",
    "build": "astro build && node scripts/security-headers.ts",
    "prebuild": "npm run tokens",
    "preview": "node scripts/serve-build.ts",
    "lint": "eslint .",
    "lint:fix": "eslint . --fix",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "typecheck": "astro check",
    "verify": "npm run tokens && astro check && eslint . && prettier --check . && vitest run && astro build && node scripts/security-headers.ts",
    "verify:full": "npm run verify && npm run test:e2e -- --retries=1 && npm run lhci",
    "tokens": "node scripts/build-tokens.ts",
    "contrast": "node scripts/check-contrast.ts",
    "surfaces": "node scripts/build-surfaces.ts",
    "herald": "node scripts/sculpt-herald.ts",
    "stills": "node scripts/capture-stills.ts",
    "mist": "node scripts/build-mist.ts",
    "nameplate": "node scripts/build-nameplate.ts",
    "resume": "node scripts/build-resume.ts",
    "diagrams": "node scripts/diagrams.ts",
    "github": "node scripts/fetch-github.ts",
    "private": "node scripts/check-private.ts",
    "lab-password": "node scripts/lab-password.ts",
    "invite": "node scripts/make-invite.ts",
    "db:setup": "node scripts/db-setup.ts",
    "db:sql": "node scripts/db-sql.ts",
    "film:record": "node scripts/film-record.ts",
    "film:shrink": "node scripts/film-shrink.ts",
    "lhci": "npm run build && npm run lhci:mobile && npm run lhci:desktop",
    "lhci:mobile": "lhci autorun --config=lighthouserc.cjs",
    "lhci:desktop": "lhci autorun --config=lighthouserc.desktop.cjs"
  },
  "dependencies": {
    "@astrojs/markdown-satteri": "0.4.10",
    "@astrojs/sitemap": "3.7.7",
    "@astrojs/vercel": "12.0.0",
    "@fontsource-variable/archivo": "6.0.0",
    "@fontsource-variable/instrument-sans": "6.0.0",
    "@fontsource/chakra-petch": "5.3.0",
    "@fontsource/federo": "5.3.1",
    "@fontsource/ibm-plex-mono": "5.3.2",
    "@fontsource/ibm-plex-sans": "5.3.1",
    "@neondatabase/serverless": "1.2.2",
    "astro": "7.4.14",
    "gsap": "3.15.1",
    "lenis": "1.3.30",
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "three": "0.188.0",
    "zod": "4.6.7"
  },
  "devDependencies": {
    "@astrojs/check": "0.9.12",
    "@axe-core/playwright": "4.14.1",
    "@eslint/js": "10.0.1",
    "@lhci/cli": "0.16.1",
    "@playwright/test": "1.65.2",
    "@types/node": "22.20.7",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "@types/three": "0.188.0",
    "eslint": "10.16.0",
    "eslint-plugin-astro": "3.2.3",
    "globals": "17.15.0",
    "jsdom": "31.0.1",
    "prettier": "3.10.1",
    "prettier-plugin-astro": "1.1.2",
    "satori": "0.64.3",
    "sharp": "0.35.6",
    "typescript": "6.0.3",
    "typescript-eslint": "8.74.0",
    "vitest": "5.1.2",
    "yaml": "2.9.1"
  }
}
~~~~~

#### FILE: tsconfig.json
~~~~~json
{
  "extends": "astro/tsconfigs/strict",
  "include": [".astro/types.d.ts", "**/*"],
  "exclude": ["dist", "**/dist"],
  "compilerOptions": {
    "jsx": "react-jsx",
    "jsxImportSource": "react",
    "paths": {
      "@core/*": ["./src/core/*"],
      "@ui/*": ["./src/ui/*"],
      "@content/*": ["./src/content/*"],
      "@design/*": ["./src/design/*"],
      "@lab/*": ["./src/lab/*"]
    }
  }
}
~~~~~

#### FILE: eslint.config.js
~~~~~js
// @ts-check
import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import globals from 'globals';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

/**
 * Architecture guard: src/core must stay framework-agnostic so the
 * engine ports unchanged to React, Svelte or plain Vite. Any framework or UI-layer
 * import inside core fails lint (and therefore `npm run verify`).
 */
const CORE_FORBIDDEN = {
  paths: [
    { name: 'astro', message: 'src/core must be framework-agnostic.' },
    { name: 'react', message: 'src/core must be framework-agnostic.' },
    { name: 'react-dom', message: 'src/core must be framework-agnostic.' },
    { name: 'vue', message: 'src/core must be framework-agnostic.' },
    { name: 'svelte', message: 'src/core must be framework-agnostic.' },
  ],
  patterns: [
    {
      group: ['astro/*', 'astro:*', 'react/*', 'react-dom/*', 'vue/*', 'svelte/*', '@astrojs/*'],
      message: 'src/core must be framework-agnostic.',
    },
    {
      // `src/core/ui` (toast/tooltip/modal queues) is framework-free core, imported via the alias.
      group: ['@ui/*', '**/ui/*', '**/ui/**', '!@core/ui/*'],
      message: 'src/core must never import from src/ui.',
    },
  ],
};

export default defineConfig(
  {
    ignores: [
      'dist/',
      '**/dist/',
      '.astro/',
      '.vercel/',
      'node_modules/',
      'playwright-report/',
      'test-results/',
      'coverage/',
      '.lighthouseci/',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // Tool configs that their loaders `require()` (Lighthouse CI): CommonJS on purpose.
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs' },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    // Promises: an un-awaited, un-caught promise hides its rejection; a promise
    // where a void callback is expected swallows it. Type-aware, so only for TypeScript files
    // (`.astro` frontmatter/scripts are thin and call into these modules). Fire-and-forget is
    // allowed when written as `void promise`, which says it on purpose.
    files: ['src/**/*.{ts,tsx}', 'scripts/**/*.ts'],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { arguments: false } },
      ],
    },
  },
  {
    // Site code reports through the UI (toasts, states) or console.warn/error; scripts are CLIs.
    files: ['src/**/*.{ts,tsx,astro}'],
    rules: { 'no-console': ['error', { allow: ['warn', 'error'] }] },
  },
  {
    // Secrets are read in one place. (src/core may not import astro:* at all, below.)
    files: ['src/**/*.{ts,tsx,astro}'],
    ignores: ['src/core/**', 'src/ui/lib/private.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { name: 'astro:env/server', message: 'Read secrets through src/ui/lib/private.ts.' },
      ],
    },
  },
  {
    files: ['src/core/**/*.{ts,js,mts}'],
    ignores: ['src/core/zod.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          ...CORE_FORBIDDEN,
          paths: [
            ...CORE_FORBIDDEN.paths,
            // Zod's JIT probe trips the CSP; src/core/zod.ts turns it off.
            { name: 'zod', message: "Import { z } from src/core/zod.ts, not 'zod'." },
          ],
        },
      ],
    },
  },
  {
    files: ['src/core/zod.ts'],
    rules: { 'no-restricted-imports': ['error', CORE_FORBIDDEN] },
  },
);
~~~~~

#### FILE: .prettierrc.json
~~~~~json
{
  "singleQuote": true,
  "printWidth": 100,
  "trailingComma": "all",
  "endOfLine": "lf",
  "plugins": ["prettier-plugin-astro"],
  "overrides": [{ "files": "*.astro", "options": { "parser": "astro" } }]
}
~~~~~

#### FILE: .prettierignore
~~~~~text
dist/
.astro/
.vercel/
node_modules/
package-lock.json
playwright-report/
test-results/
coverage/
.lighthouseci/
public/
docs/
CLAUDE.md
build-from-scratch.md
src/design/generated/
src/ui/city/mist.css
src/core/city/about/map/map.json
src/core/city/scene/data/
~~~~~

#### FILE: .gitattributes
~~~~~text
* text=auto eol=lf
*.pdf binary
*.png binary
*.jpg binary
*.avif binary
*.glb binary
*.woff2 binary
*.wasm binary
*.ktx2 binary
~~~~~

#### FILE: .gitignore
~~~~~text
node_modules/
dist/
.astro/
.vercel/
.env*
!.env.example
*.log
.DS_Store
playwright-report/
test-results/
coverage/
.lighthouseci/
public/city-video/
~~~~~

#### FILE: .nvmrc
~~~~~text
26
~~~~~

#### FILE: .env.example
~~~~~text
# The one private file. Copy it to .env.local and fill it in; Git ignores that copy.
# The live site can't read it: set the same names in Vercel (docs/DEPLOY.md).
# Every setting is optional to the build. `npm run private` lists what is set, never a value.

# Contact form: Resend's key, and the inbox that receives messages.
RESEND_API_KEY=
CONTACT_TO_EMAIL=
# Optional sender, e.g. "code-hvs <contact@example.com>", once the domain is verified in Resend.
# Unset: Resend's test sender, which only delivers to the account's own inbox.
CONTACT_FROM_EMAIL=

# The lab: 32+ random characters that sign sessions and invites, your user ID, and the hash that
# `npm run lab-password` prints. Without LAB_SECRET the lab is closed.
LAB_SECRET=
LAB_USER=
LAB_PASSWORD_HASH=
# Sign in with Google (optional): the one address let in, and the keys from Google Cloud.
LAB_GOOGLE_EMAIL=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Analytics, profiles, hours and settings (optional). Vercel sets DATABASE_URL when you add Neon.
DATABASE_URL=
# 16+ random characters: protects the daily summary job.
CRON_SECRET=
# `npm run dev` never writes visits to the database, unless this is 1.
ANALYTICS_IN_DEV=
# Optional: a token with no permissions, for the lab's GitHub profile and its own rate limit.
GITHUB_TOKEN=

# Browser tests only: "console" logs messages instead of sending them. Never set it on the live site.
CONTACT_PROVIDER=

# Feature flags, bundled into the browser. aiChat becomes PUBLIC_FLAG_AI_CHAT.
PUBLIC_FLAG_AI_CHAT=false
# 1 when building with the phone's films in public/city-video/.
PUBLIC_CITY_FILM=
~~~~~

#### FILE: vercel.json
~~~~~json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "buildCommand": "if node scripts/city-films.ts; then export PUBLIC_CITY_FILM=1; fi; npm run build",
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        {
          "key": "Content-Security-Policy",
          "value": "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' data: blob:; media-src 'self' data: blob:; worker-src 'self' blob:; frame-src 'self'; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; manifest-src 'self'"
        },
        {
          "key": "Strict-Transport-Security",
          "value": "max-age=63072000; includeSubDomains"
        },
        {
          "key": "X-Content-Type-Options",
          "value": "nosniff"
        },
        {
          "key": "X-Frame-Options",
          "value": "SAMEORIGIN"
        },
        {
          "key": "Cross-Origin-Opener-Policy",
          "value": "same-origin"
        },
        {
          "key": "Permissions-Policy",
          "value": "gyroscope=(self), accelerometer=(self), magnetometer=(), camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()"
        }
      ]
    },
    {
      "source": "/((?!lab(?:/|$)).*)",
      "headers": [
        {
          "key": "Referrer-Policy",
          "value": "strict-origin-when-cross-origin"
        }
      ]
    },
    {
      "source": "/(scene|stills|city-video)/(.*)",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=86400, stale-while-revalidate=604800"
        }
      ]
    }
  ],
  "schedules": {
    "analytics-rollup": {
      "schedule": "0 3 * * *",
      "path": "/api/analytics/rollup",
      "requestMethod": "GET"
    }
  }
}
~~~~~

#### FILE: .github/workflows/ci.yml
~~~~~yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
  # Sent by the Vercel GitHub integration for each deployment.
  deployment_status:

permissions:
  contents: read

concurrency:
  group: ci-${{ github.event_name }}-${{ github.event.deployment_status.environment }}-${{ github.event.deployment.sha || github.ref }}
  cancel-in-progress: true

jobs:
  verify:
    if: github.event_name != 'deployment_status'
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npm run verify

  e2e:
    needs: verify
    runs-on: ubuntu-latest
    timeout-minutes: 120
    strategy:
      fail-fast: false
      matrix:
        # Pull requests get Chromium alone; main pays for every browser.
        project: ${{ fromJSON(github.event_name == 'pull_request' && '["chromium"]' || '["chromium","pixel-7","firefox","webkit","iphone-14"]') }}
        shard: [1, 2, 3, 4]
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npx playwright install --with-deps chromium firefox webkit
      # Firefox needs a display and Mesa's software GL for WebGL 2.
      - if: matrix.project == 'firefox'
        run: sudo apt-get install -y --no-install-recommends xvfb libgl1-mesa-dri libegl-mesa0
      - if: matrix.project == 'firefox'
        env: { LIBGL_ALWAYS_SOFTWARE: '1' }
        run: xvfb-run -a npx playwright test --project=firefox --headed --shard=${{ matrix.shard }}/4
      - if: matrix.project != 'firefox'
        run: npx playwright test --project=${{ matrix.project }} --shard=${{ matrix.shard }}/4
      - if: failure()
        uses: actions/upload-artifact@v5
        with:
          name: playwright-${{ matrix.project }}-${{ matrix.shard }}
          path: |
            playwright-report/
            test-results/
          retention-days: 14

  lhci:
    if: >-
      github.event_name == 'deployment_status'
      && github.event.deployment_status.state == 'success'
      && startsWith(github.event.deployment_status.environment, 'Preview')
    runs-on: ubuntu-latest
    timeout-minutes: 20
    env:
      LHCI_BASE_URL: ${{ github.event.deployment_status.environment_url || github.event.deployment_status.target_url }}
      # Optional: Vercel > Settings > Deployment Protection > Protection Bypass for Automation.
      VERCEL_AUTOMATION_BYPASS_SECRET: ${{ secrets.VERCEL_AUTOMATION_BYPASS_SECRET }}
    steps:
      - uses: actions/checkout@v5
        with: { ref: '${{ github.event.deployment.sha }}' }
      - uses: actions/setup-node@v5
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npm run lhci:mobile
      - run: npm run lhci:desktop
      - if: always()
        uses: actions/upload-artifact@v5
        with:
          name: lighthouse-reports
          path: .lighthouseci/
          retention-days: 14
~~~~~

#### FILE: src/content/content.yaml
~~~~~yaml
# ALL THE WORDS AND FACTS ON THE SITE ARE IN THIS FILE.
#
# How to edit
#   1. Change the text after a colon and save. `npm run dev` shows the result straight away.
#   2. Run `npm run verify` before you commit. A mistake is reported with its line number.
#
# Rules of the format (YAML)
#   - Indentation has meaning. Keep the spaces at the start of a line as they are; never use tabs.
#   - Long text goes under `>-`, indented. It can hold any character, and its lines are joined into one.
#   - Text on the same line as its key needs 'quotes' if it contains ": " or " #", or starts with a
#     symbol. A value that is only a number needs them too: '2'.
#   - Lines that start with # are notes like this one. The site ignores them.
#
# To add a project, role or skill, copy an existing entry and change it. Every field is explained in
# src/content/README.md. Only write things that are true and that you are happy to publish.
#
# Parts, in order (search for the name with its colon, such as "projects:"):
#   profile, socials, nav, city, experience, projects, skills, achievements, education, pages, flags

# ================================================================================================
# PROFILE: your name, title and contact details, used on every page
# ================================================================================================
profile:
  name: Harshvardhan Singh
  title: Software Engineer — Systems, Data Processing & Performance Optimization
  # the sentence under your name on the home page
  tagline: >-
    I build fast, reliable software: real-time systems, data pipelines, AI tools and web apps.
  summary: >-
    Software engineer with hands-on experience building reliable, performance-oriented systems
    across embedded software, data acquisition, and intelligent applications. Strong foundation in
    systems programming, data processing, and hardware–software integration, with an interest in
    scalable infrastructure, machine learning, and data-intensive applications.
  location: Mumbai, India
  email: code.hvs@gmail.com
  # the site's address, without https://
  domain: code-hvs.vercel.app
  resume: /resume.pdf

# ================================================================================================
# SOCIALS: your links. The email address itself comes from the profile above.
# ================================================================================================
socials:
  - type: link
    id: github
    label: GitHub
    icon: github
    handle: hrsin
    url: https://github.com/hrsin
  - type: link
    id: linkedin
    label: LinkedIn
    icon: linkedin
    handle: harshvsingh2027
    url: https://www.linkedin.com/in/harshvsingh2027
  - type: email
    id: email
    label: Email
    icon: mail

# ================================================================================================
# NAV: the links at the top of the lab, privacy and 404 pages
# ================================================================================================
nav:
  logo: { label: HVS, href: / }
  items:
    - { label: About, href: /about }
    - { label: Projects, href: /projects }
    - { label: Experience, href: /experience }
    - { label: Skills, href: /skills }
    - { label: Contact, href: /contact, variant: primary }
  resume: { label: Resume, href: /resume.pdf }

# ================================================================================================
# CITY: the words on the home, About, Projects and Contact pages
# Your roles, projects and skills are in their own parts further down.
# ================================================================================================
city:
  # The three large figures. `value` must also be a metric of the role in `from`.
  stats:
    - { from: lead, value: 20x, label: faster ECU processing, short: Speed }
    - from: daq
      value: 190+
      label: sensor channels at 100% uptime
      short: Channels
    - { from: bms, value: 40%, label: fewer cell faults, short: Faults }
  # Skills shown as tools. Names exactly as under `skills`.
  toolbelt: [Git, STM32CubeIDE, Altium, asammdf GUI, Docker]
  # Shorter names for the helix on About, where the full one does not fit.
  shortSkillNames:
    Python (Tkinter, data pipelines): [Python]
    Linux & Shell Scripting: [Linux & shell scripting]
    Mixed-Signal Multi-Layer PCB Design: [Mixed-signal PCB design]
    CAN Bus / DBC (Vector CANalyzer, CANdb++): [CAN bus / DBC, Vector CANalyzer, CANdb++]
    Data Analysis & Visualization: [Data analysis]
  # The home page's roles: cards (one each) or timeline (one card for all).
  experienceCard: cards
  copy:
    # HOME PAGE: what the contact form says at its top
    panels:
      contact: Get in touch.
      contactLede: Write to me about a role or a project. I reply by email.
    # HOME PAGE: the large headline of each section. A line to an entry; each fills its column by itself.
    headlines:
      experience: ['Three years,', 'three roles,', one team]
      projects: [Things, I’ve built]
      skills: [Skills and tools]
      contact: [Say hello]
    selectedWork: Selected work
    # ABOUT PAGE, from top to bottom
    about:
      intro:
        text: >-
          I’m Harshvardhan Singh, a software engineer in Mumbai and a final-year B.Tech student in
          Electronics and Computer Programming.
        story: >-
          I spent three years building systems with Orion Racing India, a student engineering team.
          I started with firmware, moved on to a live data system with 190+ channels, and ended up
          coordinating 5+ sub-teams. I’ve also built a desktop app that uses AI, and the team’s
          website.
      experienceTitle: Three years, three roles, one team
      strengths:
        title: What I’m good at
        items:
          - title: Making things faster
            text: >-
              I replaced 5+ separate circuit boards with one. It processes 20x faster and moves data
              between nodes 8x faster.
          - title: Data you can trust
            text: >-
              My data system recorded 190+ channels with 100% uptime on every day of an
              international competition in 2024.
          - title: Tools that save people time
            text: >-
              My Python pipelines filter, decode and evaluate data automatically, which made the
              team’s analysis 3x faster.
        hint: Drag the helix to spin it, or pick a category on the bar below it.
      # {count} and {since} are filled in by the site.
      activity:
        github:
          title: My GitHub, day by day
          text: >-
            {count} public GitHub contributions since {since}. Each square is a day, and brighter
            means busier.
        hours:
          title: Where my time goes
          text: >-
            Hours from my own time tracker, next to my GitHub contributions. Each square is a day,
            and brighter means busier.
        hint: Pick a month on the bar, or point at a day.
      goodToKnow:
        title: Good to know
        readers:
          - who: If you’re hiring
            text: >-
              I graduate in August 2027. My CGPA is 8.98 out of 10 through semester 6, with honors
              in Data Science and Machine Learning. I work across systems, data, AI and web.
            link: { label: Read my résumé, href: /resume.pdf }
          - who: If we’ll work together
            text: >-
              I’ve coordinated 5+ engineering sub-teams. I standardized how our hardware and
              software connect and ran integration reviews, which cut problems between teams.
            link: { label: See the ECU project, href: /projects/six-layer-ecu }
          - who: If you use what I build
            text: >-
              I also build things people use directly, like Verse, a desktop job tracker that reads
              postings and résumés for you, and a team website.
            link: { label: See Verse, href: /projects/verse-job-tracker }
      contact:
        title: Say hello
        text: Write to me about a role or a project. Use the form, or email me directly.
        button: Send me a message
        done: Let’s talk
      map:
        label: Mumbai and Navi Mumbai
        steps:
          - { place: India, title: Based in India }
          - place: Maharashtra
            title: On the west coast, in Maharashtra
            text: The raised blocks on the coast are my two cities, Mumbai and Navi Mumbai.
          - place: Mumbai
            title: I study in Mumbai and live in Navi Mumbai
            text: >-
              I’m a student at K J Somaiya College of Engineering in Mumbai, and I live across the
              creek in Navi Mumbai.
        pins:
          - place: Mumbai
            note: where I study
            lon: 72.8998
            lat: 19.0728
            side: left
          - place: Navi Mumbai
            note: where I live
            lon: 73.02
            lat: 19.04
            side: right
    # THE STRIP at the end of the About and Projects pages
    footer: { text: Have a role or a project in mind?, link: Get in touch }
    # PROJECTS PAGE
    projectsPage:
      title: Things I’ve built
      text: >-
        Hardware, data, AI and web. Four were built with Orion Racing India, a student engineering
        team. The fifth is a desktop job tracker.
      more:
        title: Want to know who built them?
        button: Get to know me
    # CONTACT PAGE
    contactPage:
      title: Say hello
      text: >-
        Write to me about a role, a project you have in mind, or something I’ve built. A few lines
        are enough: what it is, and how I can help. I reply by email.

# ================================================================================================
# EXPERIENCE: one entry per role. Shown on the home page and on About.
# `anchor` is the link: /experience#lead. Leave out `end` for a role you still have.
# ================================================================================================
experience:
  - org: Orion Racing India
    role: Lead, Embedded Systems & Driverless Team
    anchor: lead
    period: { start: 2025-03, end: 2026-09 }
    summary: >-
      Consolidated 5+ 2-layer PCBs into a single 6-layer mixed-signal PCB, delivering 20x faster
      processing and 8x faster inter-node data transfer. Coordinated 5+ engineering sub-teams.
    bullets:
      - >-
        Architected the sensing, control, and communication pipeline for the team's 4th and 5th
        Formula Student EV prototype, coordinating 5+ engineering sub-teams.
      - >-
        Developed the perception pipeline using MRS1000 LiDAR and stereo-vision cameras for
        driverless environment sensing.
      - >-
        Consolidated 5+ 2-layer PCBs into a single 6-layer mixed-signal PCB, migrating from Arduino
        Mega to STM32H753 and integrating CAN FD, USB FS, 2.4 GHz, and LoRa — delivering 20x faster
        processing and 8x faster inter-node data transfer.
      - >-
        Standardized ECU hardware–firmware interfaces and integration reviews, reducing cross-team
        integration issues across the custom ECU and embedded software stack for the EV prototype.
    highlights:
      - 20x faster ECU processing
      - 8x faster inter-node data transfer
      - Coordinated 5+ engineering sub-teams
    metrics:
      - { value: 20x, label: faster processing }
      - { value: 8x, label: faster inter-node data transfer }
      - { value: 5+, label: engineering sub-teams coordinated }
    skills:
      - Mixed-Signal Multi-Layer PCB Design
      - Arduino
      - CAN Bus / DBC (Vector CANalyzer, CANdb++)

  - org: Orion Racing India
    role: Senior Data Acquisition Engineer
    anchor: daq
    period: { start: 2024-04, end: 2025-01 }
    summary: >-
      Designed and deployed the vehicle's complete CAN-based DAQ architecture, capturing 190+ sensor
      channels at 100% uptime across all FSA 2024 competition days. Cut lap analysis time 3x with
      automated Python pipelines.
    bullets:
      - >-
        Enabled real-time capture of 190+ sensor channels at 100% uptime across all FSA 2024
        competition days by designing and deploying the vehicle's complete CAN-based DAQ
        architecture.
      - >-
        Reduced post-session data prep time by ~60% by configuring the data logger and authoring
        custom DBC files to auto-translate raw CAN frames into physical values.
      - >-
        Cut lap analysis time 3x by building automated Python data-filtering, decoding, and
        performance-evaluation pipelines used by the vehicle dynamics team.
      - >-
        Directly supported the FSA 2024 Endurance Event completion — a first for an Indian EV team —
        through the visualization and analysis tooling used throughout the competition.
    highlights:
      - 190+ sensor channels at 100% uptime
      - ~60% less post-session data prep
      - 3x faster lap analysis
    metrics:
      - { value: 190+, label: sensor channels at 100% uptime, headline: 2 }
      - { value: ~60%, label: less post-session data prep time }
      - { value: 3x, label: faster lap analysis }
    skills:
      - CAN Bus / DBC (Vector CANalyzer, CANdb++)
      - Python (Tkinter, data pipelines)
      - Data Analysis & Visualization

  - org: Orion Racing India
    role: Senior BMS Firmware Engineer
    anchor: bms
    period: { start: 2023-09, end: 2024-04 }
    summary: >-
      Reduced cell faults by 40% and increased average run time by 25% with state-estimation and
      thermal-protection firmware for the master/slave battery management system.
    bullets:
      - >-
        Reduced cell faults by 40% and increased average run time by 25% by implementing
        state-estimation and thermal-protection firmware for the vehicle's master/slave battery
        management system.
      - >-
        Developed BMS monitoring firmware for cell voltage, temperature, and HV battery parameters,
        achieving full compliance with Formula Student rules and successful Technical Inspection at
        Formula Student Austria.
      - >-
        Built a Python/Tkinter GUI decoding CAN-logged data into live voltage, temperature, and
        pack-current visualizations, cutting BMS debugging turnaround by 2.5x for the electrical and
        mechanical sub-teams.
    highlights:
      - 40% fewer cell faults, 25% longer average run time
      - 2.5x faster BMS debugging
    metrics:
      - { value: 40%, label: fewer cell faults }
      - { value: 25%, label: longer average run time }
      - { value: 2.5x, label: faster BMS debugging turnaround }
    skills:
      - Python (Tkinter, data pipelines)
      - CAN Bus / DBC (Vector CANalyzer, CANdb++)
      - Data Analysis & Visualization

# ================================================================================================
# PROJECTS: one entry per project. `slug` is its address: /projects/<slug>.
# `visibility`: public, unlisted (only by link) or lab (behind the lab login).
# `order`: lower comes first. `card` is how it looks in the city. `body` is the write-up, in Markdown.
# Lines that start with TODO(owner) are never shown to visitors.
# ================================================================================================
projects:
  - title: Custom 6-Layer Mixed-Signal ECU
    slug: six-layer-ecu
    summary: >-
      Consolidated 5+ 2-layer PCBs into one 6-layer board, migrating Arduino Mega to STM32H753 for
      20x faster processing and 8x faster inter-node transfer.
    role: Lead, Embedded Systems & Driverless Team
    category: [embedded, hardware, pcb]
    stack: [STM32H753, CAN FD, USB FS, 2.4 GHz, LoRa, 6-layer mixed-signal PCB]
    metrics:
      - { value: 20x, label: ECU processing, headline: 1 }
      - { value: 8x, label: faster inter-node data transfer }
      - { value: 5+ → 1, label: 2-layer PCBs consolidated into one 6-layer board }
    featured: true
    order: 1
    visibility: public
    card:
      name: 6-Layer ECU
      kind: Embedded · Hardware
      tagline: >-
        5+ 2-layer PCBs consolidated into one 6-layer board, built around an STM32H753.
      tags: [STM32H753, CAN FD, USB FS, 2.4 GHz]
      visual: board
      demo: 5+ separate boards, brought together into one with six layers.
      accent: '#7fb2ff'
    body: |
      ## Problem

      The team's electronics were spread across 5+ separate 2-layer PCBs built around an Arduino Mega.

      TODO(owner): What was failing or limiting with the old setup (wiring, noise, speed, weight, reliability)?

      ## Approach

      Consolidated 5+ 2-layer PCBs into a single 6-layer mixed-signal PCB, migrating from Arduino Mega to STM32H753 and integrating CAN FD, USB FS, 2.4 GHz, and LoRa.

      Standardized ECU hardware–firmware interfaces and integration reviews across the custom ECU and embedded software stack.

      TODO(owner): What was the layer stack-up? How did you separate analog and digital grounds? Which EDA tool (Altium?) did you use? Did the firmware use an RTOS, and which one?

      ## Architecture

      TODO(owner): Add a block diagram: MCU, power, CAN FD transceivers, USB FS, 2.4 GHz and LoRa radios. What was the CAN FD bitrate (nominal / data)? What is each radio used for?

      ## Results

      - 20x faster processing.
      - 8x faster inter-node data transfer.
      - Reduced cross-team integration issues across the custom ECU and embedded software stack.

      TODO(owner): How was the 20x / 8x measured (benchmark, baseline)? Board photos or renders for the gallery?

      ## What I learned

      TODO(owner): One or two lessons from the board bring-up (e.g., what you would change in rev 2).

  - title: Driverless Perception Pipeline
    slug: driverless-perception
    summary: >-
      Fused MRS1000 LiDAR and stereo-vision camera data into a real-time perception pipeline for the
      team's first driverless prototype.
    role: Lead, Embedded Systems & Driverless Team
    category: [embedded, perception, robotics]
    stack: [MRS1000 LiDAR, Stereo-vision cameras]
    metrics: []
    featured: true
    order: 2
    visibility: public
    card:
      name: Perception
      kind: Embedded · Robotics
      tagline: >-
        Real-time LiDAR and stereo-vision fusion for the team's first driverless prototype.
      tags: [MRS1000 LiDAR, Stereo-vision cameras]
      visual: lidar
      demo: LiDAR and stereo cameras, fused into one view of what is ahead.
      accent: '#ff6b5e'
    body: |
      ## Problem

      The team's first driverless prototype needed real-time sensing of its environment.

      TODO(owner): What did the car need to detect (cones, track boundaries)? What latency or range targets did you have?

      ## Approach

      Fused MRS1000 LiDAR and stereo-vision camera data into a real-time perception pipeline for driverless environment sensing.

      TODO(owner): How were the sensors calibrated and time-synchronised? Which fusion method (early/late)? Was ROS used? What language and compute platform ran the pipeline?

      ## Architecture

      TODO(owner): Add a diagram: sensors → drivers → fusion → outputs (e.g., cone map) → planning/control.

      ## Results

      TODO(owner): Any measurable results (detection accuracy, range, latency, frame rate)? Test-track footage or point-cloud captures for the gallery?

      ## What I learned

      TODO(owner): One or two lessons from building the pipeline.

  - title: Automated Lap-Analysis Toolchain
    slug: lap-analysis-toolchain
    summary: >-
      Built Python pipelines for automated data filtering, decoding, and performance evaluation,
      cutting lap analysis time by 3x.
    role: Senior Data Acquisition Engineer
    category: [data, python]
    stack: [Python]
    metrics:
      - { value: 3x, label: faster lap analysis }
    featured: true
    order: 3
    visibility: public
    card:
      name: Lap Analysis
      kind: Data · Python
      tagline: >-
        Python pipelines for automated data filtering, decoding and performance evaluation.
      tags: [Python]
      visual: lap
      demo: A raw recording goes in; a clean, decoded signal comes out.
      accent: '#7fe0c0'
    body: |
      ## Problem

      Lap analysis for the vehicle dynamics team took 3x longer before it was automated.

      TODO(owner): What did the manual process look like before (tools, steps, time per session)?

      ## Approach

      Built automated Python data-filtering, decoding, and performance-evaluation pipelines used by the vehicle dynamics team.

      TODO(owner): Which libraries (pandas, NumPy, asammdf)? Which file formats came off the logger (MF4? CSV)? How did decoding use the DBC files?

      ## Architecture

      TODO(owner): Add a diagram: logger files → decode (DBC) → filter → evaluate → plots/reports.

      ## Results

      - Lap analysis time cut by 3x.

      TODO(owner): Any example plots or reports for the gallery? Is the code public (GitHub link)?

      ## What I learned

      TODO(owner): One or two lessons from building tooling for another team.

  - title: Verse — Personal Job Tracker
    slug: verse-job-tracker
    summary: >-
      A secure React/Electron desktop platform with a PostgreSQL backend for multi-stage pipeline
      management, using the Google Gemini LLM to parse job postings and resumes for AI-driven market
      skill analysis.
    # what a search result shows, where the summary is too long for one
    searchDescription: >-
      A desktop job tracker built with React, Electron and PostgreSQL. It uses Google Gemini to parse
      job postings and resumes and to analyze the skills they ask for.
    category: [web, ai, agentic]
    stack: [React, Electron, PostgreSQL, Google Gemini]
    metrics: []
    featured: true
    order: 4
    visibility: public
    card:
      name: Verse
      kind: Web · AI
      tagline: >-
        A secure desktop job tracker that uses Google Gemini to parse postings and resumes.
      tags: [React, Electron, PostgreSQL, Gemini]
      visual: pipeline
      demo: AI reads a job posting, and the tracker follows it stage by stage.
      accent: '#c3a6ff'
    body: |
      ## Problem

      TODO(owner): What problem did Verse solve for you (tracking many applications across stages)?

      ## Approach

      Designed a secure React/Electron desktop platform with a PostgreSQL backend for multi-stage pipeline management. Integrated the Google Gemini LLM to automate the parsing of both complex job postings and user resumes, enabling AI-driven market skill analysis.

      TODO(owner): What does "secure" cover here (local encryption, auth, key storage)? How is the Gemini output structured and validated?

      ## Architecture

      TODO(owner): Add a diagram: Electron app (React UI) ↔ PostgreSQL; Gemini parsing flow. When did you build it (dates)? Is it solo work?

      ## Results

      TODO(owner): Any usage numbers or outcomes? Screenshots for the gallery? GitHub or demo link?

      ## What I learned

      TODO(owner): One or two lessons from integrating an LLM into a desktop app.

  - title: Orion Racing India Website
    slug: orion-website
    summary: >-
      Developed and deployed a responsive team website to showcase engineering projects, support
      recruitment, and strengthen sponsor visibility.
    category: [web]
    stack: [React, Node.js, JavaScript, Vercel]
    metrics: []
    featured: true
    order: 5
    links: { site: https://www.orionracingindia.com/ }
    visibility: public
    card:
      name: Orion Website
      kind: Web
      tagline: >-
        A responsive team website for engineering projects, recruitment and sponsor visibility.
      tags: [React, Node.js, JavaScript, Vercel]
      visual: site
      demo: One team site that fits every screen, from desktop to phone.
      accent: '#ffb27a'
    body: |
      ## Problem

      The team needed a site to showcase its engineering projects, support recruitment, and strengthen sponsor visibility.

      ## Approach

      Developed and deployed a responsive team website using React-based frontend development and Vercel deployment.

      TODO(owner): What does Node.js do in this project (API, build tooling)? Were you the sole developer?

      ## Architecture

      TODO(owner): Pages/sections of the site and how content is managed.

      ## Results

      TODO(owner): Any traffic, recruitment or sponsor outcomes? Screenshots for the gallery?

      ## What I learned

      TODO(owner): One or two lessons from building a site for a team.

  - title: Lab Sample
    slug: lab-sample
    summary: >-
      Placeholder project that exists only to exercise lab visibility (phase 09). Not a real project.
    category: [ai]
    stack: []
    metrics: []
    featured: false
    order: 99
    visibility: lab
    body: |
      ## Problem

      Placeholder. `visibility: lab` means this page renders only under `/lab/projects/lab-sample` and never appears in public lists.

      ## Approach

      Replace or delete this entry once a real lab project exists.

# ================================================================================================
# SKILLS: `usedIn` lists the projects (slug) and roles (anchor) where you used it.
# A role you name here must also list the skill under its own `skills`.
# ================================================================================================
skills:
  - id: software
    label: Software
    items:
      - name: Python (Tkinter, data pipelines)
        usedIn: [lap-analysis-toolchain, daq, bms]
      - name: Rust
      - name: C/C++
      - name: Git
      - name: Linux & Shell Scripting
      - name: React
        usedIn: [orion-website, verse-job-tracker]
      - name: JavaScript
        usedIn: [orion-website]
      - name: Node.js
        usedIn: [orion-website]
      - name: Flutter
      - name: Dart

  - id: embedded
    label: Embedded & Firmware
    items:
      - name: RTOS
      - name: STM32CubeIDE
      - name: Arduino
        usedIn: [six-layer-ecu, lead]
      - name: SPI/I2C/UART
      - name: Mixed-Signal Multi-Layer PCB Design
        usedIn: [six-layer-ecu, lead]
      - name: Altium

  - id: data-networking
    label: Data & Networking
    items:
      - name: CAN Bus / DBC (Vector CANalyzer, CANdb++)
        usedIn: [six-layer-ecu, lead, daq, bms]
      - name: asammdf GUI
      - name: ROS
      - name: SQL
        usedIn: [verse-job-tracker]

  - id: ai-ml
    label: AI/ML
    items:
      - name: PyTorch
      - name: NumPy
      - name: Pandas
      - name: scikit-learn
      - name: Data Analysis & Visualization
        usedIn: [lap-analysis-toolchain, daq, bms]
      - name: RAG
      - name: Docker
      - name: ML fundamentals

  - id: web-design
    label: Web/Design
    note: Demonstrated by this site.
    items:
      - name: Astro
      - name: TypeScript
      - name: Three.js/WebGL
      - name: GSAP
      - name: Design systems
      - name: Motion design

# ================================================================================================
# ACHIEVEMENTS: awards. `short` is the wording for narrow panels.
# ================================================================================================
achievements:
  - id: best-firmware
    award: true # listed as an award for search engines; leave out for other results
    title: Best Firmware Award
    event: Formula Bharat 2026
    year: 2026
    description: >-
      Won Best Firmware Award at Formula Bharat 2026, recognizing overall embedded systems and
      firmware engineering excellence among 40+ national EV teams.
    metrics:
      - { value: Best Firmware, label: Formula Bharat 2026, headline: 3 }
      - { value: 40+, label: national EV teams }
    short:
      title: Best Firmware Award
      text: Formula Bharat 2026, among 40+ national EV teams.

  - id: fsa-2024-endurance
    title: Formula Student Austria 2024 Endurance
    event: Formula Student Austria 2024
    year: 2024
    description: >-
      Led Orion Racing India's Software team as one of only 2 Indian teams (out of 60+ international
      entries) to qualify for and complete the Formula Student Austria 2024 Endurance Event.
    metrics:
      - { value: '2', label: Indian teams to qualify for and complete it }
      - { value: 60+, label: international entries }
    short:
      title: Formula Student Austria Endurance
      text: >-
        Led the software team of one of only 2 Indian teams (out of 60+ international entries) to
        qualify for and complete it.

# ================================================================================================
# EDUCATION
# ================================================================================================
education:
  - id: kjsce
    institution: K J Somaiya College of Engineering
    location: Mumbai
    degree: B.Tech, Electronics and Computer Programming
    period: { start: 2023-08, end: 2027-08 }
    grade: 'CGPA: 8.98 / 10 (through Semester 6)'
    honors: [Honors in Data Science & Machine Learning]

# ================================================================================================
# PAGES: titles and descriptions for search engines, and the privacy and 404 pages
# ================================================================================================
pages:
  # The tab title, the description under a search result, and the small line on link previews.
  # {name} is your name, {orgs} the teams you have worked with.
  # Search engines cut off a title after about 65 characters (your name is added to it) and a
  # description after about 165.
  search:
    # The home page's title is your name, the first part of your title and your city.
    home:
      description: >-
        {name} is a software engineer in Mumbai, India, building embedded and real-time systems,
        data pipelines, AI tools and web apps.
    about:
      title: 'About: Roles, Awards and Education'
      description: >-
        Meet {name}, a software engineer and final-year B.Tech student at K J Somaiya College of
        Engineering, Mumbai: roles, skills, awards and education.
      label: // profile
    projects:
      title: Embedded, Data, AI and Web Projects
      description: >-
        Projects by {name}: a 6-layer STM32 ECU, LiDAR and stereo-vision perception, Python lap
        analysis, an AI job tracker and a team website.
      label: // index
    experience:
      title: Experience at {orgs}
      description: >-
        Three years at {orgs}: battery management firmware, a CAN data system with 190+ channels,
        and leading the embedded systems and driverless team.
      label: // timeline
    skills:
      title: 'Skills: Python, C/C++, STM32 and CAN'
      description: >-
        What {name} works with: Python, C/C++, Rust, STM32 firmware, RTOS, PCB design, CAN bus,
        PyTorch, RAG, React and TypeScript.
      label: // stack
    contact:
      title: Contact
      description: >-
        Get in touch with {name}, a software engineer in Mumbai, about a role, a collaboration or a
        project. Use the form or send an email.
      label: // open channel
  # What this page promises is what the code does (src/core/analytics): change both together.
  privacy:
    title: Privacy
    description: What this site counts, what it never keeps, and your choice.
    label: // analytics
    lede: >-
      This site counts visits so its owner can see what people read. It runs its own counter: no ad
      networks, no third-party trackers.
    choiceTitle: Your choice
    sections:
      - title: What is counted
        points:
          - >-
            Which pages are opened, how long each stays on screen, and how far down it is read.
          - Where on a page clicks land, as positions only (to draw a heat map).
          - >-
            Which projects are viewed, how fast pages load, and how quickly they respond.
          - >-
            How long each part of the 3D city takes to load, how smoothly it runs, and whether a
            visitor left before it appeared.
          - >-
            The kind of device (phone, tablet or computer), the window size, the country and
            continent. The width of the screen is used to estimate the kind of computer (a laptop or
            a large screen); the width itself is not kept.
          - >-
            The name of the site a visitor came from, such as linkedin.com, and the campaign tags in
            the link that brought them (utm_source, utm_medium, utm_campaign).
          - >-
            Which kind of link is clicked: the resume, email, LinkedIn, GitHub, a project's demo or
            code, or another site. The kind only, never the address.
          - >-
            Whether a page was missing or met a script error (never the error's message).
          - >-
            How many messages the contact form sends (a count, nothing from the message).
      - title: What is never kept
        points:
          - IP addresses, names or email addresses.
          - Anything typed into a form.
          - >-
            Full links: only the name of the site a visitor came from, and its campaign tags.
      - title: Return visits
        text: >-
          Only if you choose Accept, your browser keeps a random ID so a second visit counts as a
          return. The server scrambles it the moment it arrives and stores only the scrambled form,
          which can't be turned back into the ID or linked to you. Choosing Decline, here or on the
          notice, deletes the ID from your browser; the scrambled form is forgotten a year after its
          last visit.
      - title: When nothing is sent
        text: >-
          If your browser sends Do Not Track or Global Privacy Control, the site sends nothing at
          all and doesn't ask. The owner's own browsers are not counted either.
      - title: How long it is kept
        text: >-
          Each week the raw counts are added up into a weekly summary and deleted straight away.
          When a month ends, its weekly summaries are combined into one monthly summary and the
          weeklies are deleted. Only those summaries remain, plus the scrambled return-visit IDs,
          each forgotten a year after its last visit.
  notFound:
    title: Signal lost
    description: This page does not exist.
    label: // error 404
    lede: No transmission at this address. The link may be old or mistyped.
    button: Return to base

# ================================================================================================
# FLAGS: features to switch on (true) or off (false)
# ================================================================================================
flags:
  aiChat: false
  sceneThemeSwitcher: false
  soundFx: false
  labTeaser: true
  webgpu: false
  gyro: false
~~~~~

#### FILE: src/design/tokens.json
~~~~~json
{
  "color": {
    "primitive": {
      "neutral": {
        "100": "#ECF2FF",
        "400": "#A3A9C6",
        "500": "#74789A",
        "700": "#3A3958",
        "800": "#24233B",
        "850": "#131225",
        "900": "#0B0A16",
        "950": "#05040A"
      },
      "cyan": { "300": "#7DF6FF", "400": "#19F0FF", "950": "#031316" },
      "magenta": { "500": "#FF2BD6" },
      "amber": { "500": "#FF9A3C" },
      "green": { "400": "#B6FF3A" },
      "rose": { "500": "#F43F5E" }
    },
    "semantic": {
      "color": {
        "bg": "{color.neutral.950}",
        "surface-1": "{color.neutral.900}",
        "surface-2": "{color.neutral.850}",
        "border": "{color.neutral.800}",
        "border-strong": "{color.neutral.700}",
        "text": "{color.neutral.100}",
        "text-muted": "{color.neutral.400}",
        "text-faint": "{color.neutral.500}",
        "primary": "{color.cyan.400}",
        "primary-hover": "{color.cyan.300}",
        "primary-soft": "rgb(25 240 255 / 0.1)",
        "on-primary": "{color.cyan.950}",
        "accent": "{color.magenta.500}",
        "on-accent": "{color.neutral.950}",
        "amber": "{color.amber.500}",
        "success": "{color.green.400}",
        "on-success": "{color.neutral.950}",
        "danger": "{color.rose.500}",
        "on-danger": "{color.neutral.950}",
        "focus": "{color.cyan.400}",
        "scrim": "rgb(5 4 10 / 0.72)"
      }
    }
  },
  "typography": {
    "primitive": {
      "family": {
        "chakra": "'Chakra Petch', ui-sans-serif, system-ui, sans-serif",
        "plex": "'IBM Plex Sans', 'IBM Plex Sans Fallback', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
        "plex-mono": "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
      },
      "scale": {
        "0": "clamp(1rem, 0.9583rem + 0.1852vw, 1.125rem)",
        "1": "clamp(1.2rem, 1.1312rem + 0.3056vw, 1.4063rem)",
        "2": "clamp(1.44rem, 1.3341rem + 0.4708vw, 1.7578rem)",
        "3": "clamp(1.728rem, 1.5716rem + 0.6952vw, 2.1973rem)",
        "4": "clamp(2.0736rem, 1.8493rem + 0.997vw, 2.7466rem)",
        "5": "clamp(2.4883rem, 2.1734rem + 1.3999vw, 3.4332rem)",
        "6": "clamp(2.986rem, 2.5508rem + 1.9341vw, 4.2915rem)",
        "7": "clamp(3.5832rem, 2.9894rem + 2.6389vw, 5.3644rem)",
        "-2": "clamp(0.75rem, 0.7333rem + 0.0741vw, 0.8rem)",
        "-1": "clamp(0.875rem, 0.8583rem + 0.0741vw, 0.925rem)"
      },
      "weight": { "400": 400, "500": 500, "600": 600, "700": 700 },
      "leading": { "display": 1.1, "snug": 1.3, "body": 1.5 },
      "tracking": { "tight": "-0.01em", "normal": "0", "wide": "0.08em", "wider": "0.16em" }
    },
    "semantic": {
      "font": {
        "display": "{typography.family.chakra}",
        "body": "{typography.family.plex}",
        "mono": "{typography.family.plex-mono}"
      },
      "text": {
        "xs": "{typography.scale.-2}",
        "sm": "{typography.scale.-1}",
        "base": "{typography.scale.0}",
        "lg": "{typography.scale.1}",
        "xl": "{typography.scale.2}",
        "2xl": "{typography.scale.3}",
        "3xl": "{typography.scale.4}",
        "4xl": "{typography.scale.5}",
        "5xl": "{typography.scale.6}",
        "6xl": "{typography.scale.7}"
      },
      "weight": {
        "regular": "{typography.weight.400}",
        "medium": "{typography.weight.500}",
        "semibold": "{typography.weight.600}",
        "bold": "{typography.weight.700}"
      },
      "leading": {
        "display": "{typography.leading.display}",
        "snug": "{typography.leading.snug}",
        "body": "{typography.leading.body}"
      },
      "tracking": {
        "tight": "{typography.tracking.tight}",
        "normal": "{typography.tracking.normal}",
        "wide": "{typography.tracking.wide}",
        "wider": "{typography.tracking.wider}"
      }
    }
  },
  "spacing": {
    "primitive": {
      "step": {
        "0": "0",
        "1": "0.25rem",
        "2": "0.5rem",
        "3": "0.75rem",
        "4": "1rem",
        "5": "1.25rem",
        "6": "1.5rem",
        "8": "2rem",
        "10": "2.5rem",
        "12": "3rem",
        "16": "4rem",
        "20": "5rem",
        "24": "6rem"
      },
      "fluid": {
        "section": "clamp(4rem, 2.6667rem + 5.9259vw, 8rem)",
        "gutter": "clamp(1rem, 0.6667rem + 1.4815vw, 2rem)"
      },
      "size": { "container": "75rem", "prose": "68ch" }
    },
    "semantic": {
      "space": {
        "0": "{spacing.step.0}",
        "1": "{spacing.step.1}",
        "2": "{spacing.step.2}",
        "3": "{spacing.step.3}",
        "4": "{spacing.step.4}",
        "5": "{spacing.step.5}",
        "6": "{spacing.step.6}",
        "8": "{spacing.step.8}",
        "10": "{spacing.step.10}",
        "12": "{spacing.step.12}",
        "16": "{spacing.step.16}",
        "20": "{spacing.step.20}",
        "24": "{spacing.step.24}",
        "section": "{spacing.fluid.section}",
        "gutter": "{spacing.fluid.gutter}"
      },
      "size": { "container": "{spacing.size.container}", "prose": "{spacing.size.prose}" }
    }
  },
  "radius": {
    "primitive": {
      "step": { "0": "0", "4": "4px", "8": "8px", "12": "12px", "16": "16px", "full": "9999px" }
    },
    "semantic": {
      "radius": {
        "none": "{radius.step.0}",
        "sm": "{radius.step.4}",
        "md": "{radius.step.8}",
        "lg": "{radius.step.16}",
        "pill": "{radius.step.full}",
        "chamfer": "{radius.step.12}"
      }
    }
  },
  "motion": {
    "primitive": {
      "duration": { "80": "80ms", "150": "150ms", "250": "250ms", "450": "450ms", "900": "900ms" },
      "curve": {
        "expo-out": "cubic-bezier(0.16, 1, 0.3, 1)",
        "in-out": "cubic-bezier(0.65, 0, 0.35, 1)",
        "back-out": "cubic-bezier(0.3, 1.5, 0.6, 1)",
        "linear": "linear"
      }
    },
    "semantic": {
      "dur": {
        "instant": "{motion.duration.80}",
        "fast": "{motion.duration.150}",
        "base": "{motion.duration.250}",
        "slow": "{motion.duration.450}",
        "cinematic": "{motion.duration.900}"
      },
      "ease": {
        "out": "{motion.curve.expo-out}",
        "in-out": "{motion.curve.in-out}",
        "snap": "{motion.curve.back-out}",
        "linear": "{motion.curve.linear}"
      }
    }
  },
  "z": {
    "primitive": {
      "layer": {
        "0": 0,
        "1": 1,
        "10": 10,
        "100": 100,
        "400": 400,
        "500": 500,
        "600": 600,
        "700": 700,
        "1000": 1000,
        "1100": 1100,
        "minus-2": -2,
        "minus-1": -1
      }
    },
    "semantic": {
      "z": {
        "local-bottom": "{z.layer.minus-2}",
        "local-below": "{z.layer.minus-1}",
        "local-above": "{z.layer.1}",
        "canvas": "{z.layer.0}",
        "content": "{z.layer.10}",
        "nav": "{z.layer.100}",
        "widget": "{z.layer.400}",
        "overlay": "{z.layer.500}",
        "toast": "{z.layer.600}",
        "tooltip": "{z.layer.700}",
        "loader": "{z.layer.1000}",
        "cursor": "{z.layer.1100}"
      }
    }
  },
  "shadow": {
    "primitive": {
      "glow": {
        "cyan": "0 0 12px rgb(25 240 255 / 0.45)",
        "cyan-tight": "0 0 6px rgb(25 240 255 / 0.6)",
        "magenta": "0 0 12px rgb(255 43 214 / 0.45)",
        "rose": "0 0 12px rgb(244 63 94 / 0.45)",
        "cyan-inset": "inset 0 0 12px rgb(25 240 255 / 0.25)"
      },
      "drop": {
        "sm": "0 1px 2px rgb(0 0 0 / 0.4)",
        "md": "0 8px 24px rgb(0 0 0 / 0.45)",
        "lg": "0 24px 64px rgb(0 0 0 / 0.55)"
      }
    },
    "semantic": {
      "glow": {
        "primary": "{shadow.glow.cyan}",
        "primary-tight": "{shadow.glow.cyan-tight}",
        "accent": "{shadow.glow.magenta}",
        "danger": "{shadow.glow.rose}",
        "primary-inset": "{shadow.glow.cyan-inset}"
      },
      "shadow": { "sm": "{shadow.drop.sm}", "md": "{shadow.drop.md}", "lg": "{shadow.drop.lg}" }
    }
  }
}
~~~~~

#### FILE: src/ui/city/theme.css
~~~~~css
/* The city's page and the pages over it. Night is the default; dusk wears night. Lab, privacy and 404 use tokens.json. */
:root {
  --ink: #05040a; /* the page's ground */
  --paper: #f7f4ee; /* text straight on the scene */
  --paper-70: rgb(236 242 255 / 0.7);
  --paper-50: rgb(236 242 255 / 0.5);
  --paper-30: rgb(236 242 255 / 0.3);
  --paper-12: rgb(236 242 255 / 0.12);
  --line: rgb(247 244 238 / 0.24);
  --field: rgb(0 0 0 / 0.34);
  --scrim-rgb: 3, 2, 8; /* the veil behind words on the scene */
  --mist: 12 20 44;

  /* signs: plates and buttons, dark at every time of day */
  --sign-gold: #eebf62;
  --sign-brass: #b9822c;
  --sign-cream: #f7f4ee;
  --sign-glass: #061418;
  --sign-alert: #ff9d92; /* something to put right */
  --sign-pane: rgb(6 20 24 / 0.86);
  --sign-enamel: rgb(12 32 38 / 0.9);
  --sign-face: 'Federo', 'Yu Gothic UI', serif;
  --sign-line: var(--sign-gold);
  --sign-accent: var(--sign-gold); /* an accent straight on the scene */
  --sign-lit: 30%; /* how much the lines light the glass */
  --sign-ease: 0.3s var(--ease);
  --ring: var(--sign-accent); /* round what has the focus */

  /* the home page's own lettering and accent */
  --type-head: 'Archivo Variable', 'Arial Black', sans-serif;
  --type-body: 'Instrument Sans Variable', system-ui, sans-serif;
  --brand: #eebf62;
  --brand-deep: #6d4600; /* as text on day's pale mist */
  --brand-fill: #91610f; /* the opening's letters by day */
  --brand-line: #b9822c; /* the plates' unlit metal by day */

  /* the pages' lettering */
  --display: var(--sign-face);
  --sans: 'IBM Plex Sans', system-ui, sans-serif;
  --mono: 'IBM Plex Mono', ui-monospace, Consolas, monospace;

  /* what is drawn on the pages: grain in the Herald's teal, and the one chosen thing in gold */
  --grain-quiet: #17454a;
  --grain-deep: #1f7078;
  --grain: #4fb3b0;
  --grain-lit: #e4fbf5;
  --mark: var(--sign-accent);

  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --pad: clamp(18px, 2.6vw, 40px);
  --rail: 132px;
  --tab: 58px; /* what the menu's tab takes of the right edge: text keeps clear of it */
  color-scheme: dark;
}
@media (max-width: 760px), (max-aspect-ratio: 9/10) {
  :root {
    --tab: 40px;
  }
}
html[data-brand='teal'] {
  --brand: #8adfd6;
  --brand-deep: #00565c;
  --brand-fill: #006a70;
  --brand-line: #3f918c;
}
html[data-mood='dusk'] {
  --sign-lit: 16%;
}

/* Day: dark ink on the pale city, and signs whose lamps are off. */
html[data-theme='day'] {
  --ink: #eef2f5;
  --paper: #101a28;
  --paper-70: rgb(16 26 40 / 0.82);
  --paper-50: rgb(16 26 40 / 0.7);
  --paper-30: rgb(16 26 40 / 0.42);
  --paper-12: rgb(16 26 40 / 0.16);
  --line: rgb(20 50 75 / 0.2);
  --field: rgb(255 255 255 / 0.6);
  --scrim-rgb: 232, 239, 244;
  --mist: 232 240 246;
  --sign-line: var(--sign-brass);
  --sign-accent: #6b430c;
  --sign-lit: 0%;
  --grain-quiet: #a9cdc9;
  --grain-deep: #5fa19d;
  --grain: #1c6f73;
  --grain-lit: #0b3b40;
  color-scheme: light;
}

/* The home page's overlay (.ui) takes its own lettering and accent; pages and the menu keep the city's. */
.ui {
  --sans: var(--type-body);
  --mono: var(--type-body);
  --display: var(--type-body);
  --sign-face: var(--type-body);
  --sign-gold: var(--brand);
  --sign-line: var(--brand);
  --sign-accent: var(--brand);
}
html[data-theme='day'] .ui {
  --sign-line: var(--brand-line);
  --sign-accent: var(--brand-deep);
}

/* Long text stands on the pages' plates: a little more solid. */
.page {
  --sign-pane: rgb(6 20 24 / 0.92);
}

/* Whatever stands on a sign, or on something else that is dark by day too (.on-sign), has light words. */
.on-sign,
.sign,
.sign-action,
.chip {
  --sign-accent: var(--tone, var(--sign-gold));
  --ring: var(--tone, var(--sign-gold));
  --ink: var(--sign-glass);
  --paper: var(--sign-cream);
  --paper-70: rgb(247 244 238 / 0.82);
  --paper-50: rgb(247 244 238 / 0.68);
  --paper-30: rgb(247 244 238 / 0.34);
  --paper-12: rgb(247 244 238 / 0.16);
  --line: rgb(247 244 238 / 0.24);
  --field: rgb(0 0 0 / 0.34);
  --grain-quiet: #17454a;
  --grain-deep: #1f7078;
  --grain: #4fb3b0;
  --grain-lit: #e4fbf5;
  color-scheme: dark;
}
~~~~~

#### FILE: src/ui/city/sign/sign.css
~~~~~css
/* What the page puts on the city is made like the city's own signs: smoked glass, dark at every time of day,
   an outer and an inner line, the top left and bottom right corners cut. The colours are in ../theme.css. */

:where(.sign) {
  position: relative;
  padding: 22px 26px;
}
.sign,
.sign-action,
.chip {
  isolation: isolate;
  color: var(--paper);
}
/* The look is drawn on two layers behind, so that nothing cuts off a focus ring or a shadow of the contents. */
:is(.sign, .sign-action, .chip)::before,
:is(.sign, .sign-action, .chip)::after {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 0;
  pointer-events: none;
  /* the two lines across the cut corners; the rest of the outline is the border */
  background:
    linear-gradient(
        135deg,
        transparent calc(50% - 0.6px),
        var(--edge) 0 calc(50% + 0.6px),
        transparent 0
      )
      0 0 / var(--cut) var(--cut) border-box no-repeat,
    linear-gradient(
        135deg,
        transparent calc(50% - 0.6px),
        var(--edge) 0 calc(50% + 0.6px),
        transparent 0
      )
      100% 100% / var(--cut) var(--cut) border-box no-repeat,
    var(--fill, none);
  border: 1px solid var(--edge);
  box-shadow: inset 0 0 18px color-mix(in srgb, var(--edge) var(--sign-lit), transparent);
  clip-path: polygon(
    var(--cut) 0,
    100% 0,
    100% calc(100% - var(--cut)),
    calc(100% - var(--cut)) 100%,
    0 100%,
    0 var(--cut)
  );
  transition:
    border-color var(--sign-ease),
    box-shadow 0.6s var(--ease),
    background-color var(--sign-ease);
}
.sign {
  --cut: 14px;
  --edge: color-mix(in srgb, var(--tone, var(--sign-line)) 62%, transparent);
}
.sign::before {
  --fill: linear-gradient(var(--sign-pane), var(--sign-pane));
  backdrop-filter: blur(14px) saturate(1.15);
}
.sign::after {
  --edge: color-mix(in srgb, var(--tone, var(--sign-line)) 48%, transparent);
  inset: 5px;
}

/* ---------- buttons ---------- */
.sign-action,
.chip {
  --cut: 8px;
  --edge: color-mix(in srgb, var(--tone, var(--sign-line)) 80%, transparent);
  position: relative;
  isolation: isolate;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  cursor: pointer;
  text-decoration: none;
  transition: color var(--sign-ease);
}
.sign-action {
  padding: 4px 24px;
  font-family: var(--sign-face);
  font-size: 20px;
  line-height: 1.2;
}
:is(.sign-action, .chip)::before {
  --fill: linear-gradient(var(--sign-enamel), var(--sign-enamel));
}
:is(.sign-action, .chip)::after {
  inset: 4px;
  opacity: 0.45;
  transition: opacity var(--sign-ease);
}
:is(.sign-action, .chip):is(:hover, :focus-visible) {
  --edge: var(--tone, var(--sign-gold));
  color: var(--tone, var(--sign-gold));
}
:is(.sign-action, .chip):is(:hover, :focus-visible)::after {
  opacity: 1;
}
:is(.sign-action, .chip):focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: 3px;
}
:is(.sign-action, .chip):active {
  translate: 0 1px;
}
:is(.sign-action, .chip):is(:disabled, [aria-disabled='true']) {
  color: var(--paper-50);
  cursor: default;
}
.sign-action[aria-disabled='true'] {
  cursor: progress;
}
/* chosen, among several */
.sign-action[aria-pressed='true'] {
  --edge: var(--tone, var(--sign-gold));
}
.sign-action[aria-pressed='true']::before {
  --sign-enamel: color-mix(in srgb, var(--tone, var(--sign-gold)) 24%, var(--sign-glass));
}
.ui .sign-action {
  font-size: 17px;
  font-weight: 600;
}
.sign-action__arrow {
  width: 18px;
  height: 18px;
  margin-right: 6px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
}
.sign-action--quiet {
  padding: 4px 6px;
  font-size: 18px;
  text-decoration: underline 1px;
  text-underline-offset: 6px;
}
.sign-action--quiet::before,
.sign-action--quiet::after {
  content: none;
}

/* ---------- a section's plate ---------- */
/* What is long scrolls inside it; the way on stays in sight below. */
.panel__sign {
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.panel__glass {
  min-height: 0;
  overflow: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--paper-30) transparent;
  overscroll-behavior: contain;
}
/* room for the focus rings at the scroller's edge */
.panel__glass {
  margin: -6px;
  padding: 6px;
}
.panel__action {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  margin-top: 18px;
}
.sign .field select {
  color-scheme: dark;
}
.sign .form__pair {
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
}
.sign :is(.field__error, .form__status[data-phase='failed']) {
  color: var(--sign-alert);
}
.sign .field [aria-invalid='true'] {
  border-color: var(--sign-alert);
}
@media (max-width: 760px), (max-aspect-ratio: 9/10) {
  :where(.sign) {
    padding: 18px;
  }
  .panel__action {
    margin-top: 14px;
  }
}
~~~~~

#### FILE: src/core/db/schema.ts
~~~~~ts
/**
 * Every table, in one place. No imports, so scripts can load it under plain Node. Each statement can be run twice.
 * Days are UTC. `vals`, not `values`, which is a reserved word.
 */
export const SCHEMA_SQL = [
  // analytics
  `create table if not exists analytics_events (
     id bigserial primary key, at timestamptz not null, view text not null,
     kind text not null, data jsonb not null)`,
  `create index if not exists analytics_events_at on analytics_events (at)`,
  `create index if not exists analytics_events_view on analytics_events (view) where kind = 'view'`,
  `create table if not exists analytics_emails (at timestamptz not null)`,
  `create table if not exists analytics_dropped (at timestamptz not null, n integer not null)`,
  `create table if not exists analytics_visitors (
     id_hash text primary key, first_week timestamptz not null, last_seen timestamptz not null)`,
  `create index if not exists analytics_visitors_last_seen on analytics_visitors (last_seen)`,
  `create table if not exists analytics_weeks (
     week_start timestamptz primary key, month_key text not null, summary jsonb not null)`,
  `create table if not exists analytics_months (
     month_key text primary key, summary jsonb not null)`,
  // profiles
  `create table if not exists profiles (
     id serial primary key, name text not null, link text not null, kind text not null,
     username text, metrics jsonb not null, last_error text, updated_at timestamptz)`,
  `create table if not exists profile_snapshots (
     profile_id integer not null references profiles (id) on delete cascade,
     day date not null, vals jsonb not null, primary key (profile_id, day))`,
  /** One row, 'seeded', once the starting profiles were added. */
  `create table if not exists profile_meta (k text primary key)`,
  // hours
  `create table if not exists hour_kinds (
     id text primary key, name text not null, position serial)`,
  `create table if not exists hour_entries (
     day date not null, kind text not null references hour_kinds (id) on delete cascade,
     hours numeric(4,2) not null, primary key (day, kind))`,
  /** One row, 'seeded', once the starting kinds were added. */
  `create table if not exists hour_meta (k text primary key)`,
  // settings
  `create table if not exists site_settings (
     k text primary key, v text not null, updated_at timestamptz not null default now())`,
];
~~~~~

#### FILE: src/core/city/scene/data/paths.json
~~~~~json
{
  "pace": [1, 1, 1, 2],
  "flights": [
    { "name": "hero-experience", "keys": [
      {"t":0,"pos":[-10,352,1180],"look":{"point":[0,470,-1500]},"fov":42,"shift":0.12},
      {"t":2.1,"pos":[8,312,1040],"fov":49,"shift":0},
      {"t":3.2,"pos":[3,276,900],"look":{"point":[66,251,636]},"fov":48,"shift":0.06},
      {"t":4,"pos":[-3,258,800],"fov":45,"shift":0.13},
      {"t":6,"pos":[2,251.5,711],"look":{"point":[66,251,636]},"fov":46,"shift":0.19}
    ] },
    { "name": "experience-projects", "keys": [
      {"t":0,"pos":[2,251.5,711],"look":{"point":[66,251,636]},"fov":46,"shift":0.19},
      {"t":2.1,"pos":[-20,238,612],"look":{"ahead":1},"fov":52,"shift":0},
      {"t":3.4,"pos":[-6,186,438],"look":{"ahead":0.9},"fov":56,"shift":0},
      {"t":4.6,"pos":[6,150,240],"fov":56,"shift":0},
      {"t":5.5,"pos":[34,137,142],"fov":56,"shift":0},
      {"t":6.5,"pos":[98,126,125],"look":{"point":[260,97.1,120]},"fov":52,"shift":0.04},
      {"t":7.5,"pos":[176,114,137],"fov":48,"shift":0.1},
      {"t":8.4,"pos":[226,103.5,139.2],"look":{"point":[260,97.1,120]},"fov":44,"shift":0.14},
      {"t":10.4,"pos":[253.4,97.7,124.6],"look":{"point":[260,97.1,120]},"fov":40,"shift":0.18}
    ] },
    { "name": "projects-skills", "keys": [
      {"t":0,"pos":[253.4,97.7,124.6],"look":{"point":[260,97.1,120]},"fov":40,"shift":0.18},
      {"t":1.8,"pos":[238,110,131],"look":{"point":[260,97.1,120]},"fov":46,"shift":0.06},
      {"t":3.4,"pos":[205,168,128],"look":{"point":[236,118,60]},"fov":54,"shift":0},
      {"t":5.1,"pos":[186,238,40],"fov":56,"shift":0},
      {"t":6.6,"pos":[160,292,-150],"look":{"ahead":1.3},"fov":55,"shift":0},
      {"t":8,"pos":[104,326,-370],"look":{"point":[150,325,-760]},"fov":50,"shift":-0.05},
      {"t":9.3,"pos":[60,331,-560],"fov":48,"shift":-0.03},
      {"t":11.4,"pos":[40,330,-640],"look":{"point":[150,322,-760]},"fov":56,"shift":-0.03}
    ] },
    { "name": "skills-contact", "keys": [
      {"t":0,"pos":[40,330,-640],"look":{"point":[150,322,-760]},"fov":56,"shift":-0.03},
      {"t":2.4,"pos":[-10,410,-800],"fov":52,"shift":0},
      {"t":4.2,"pos":[-150,600,-1110],"look":{"point":[6,815,-1500]},"fov":55,"shift":0},
      {"t":5.7,"pos":[-250,750,-1390],"look":{"point":[6,815,-1500]},"fov":56,"shift":0},
      {"t":7.2,"pos":[-205,800,-1630],"look":{"point":[6,815,-1500]},"fov":56,"shift":0},
      {"t":8.7,"pos":[-20,830,-1745],"look":{"point":[6,815,-1500]},"fov":56,"shift":0},
      {"t":10.2,"pos":[170,885,-1700],"look":{"point":[6,815,-1500]},"fov":56,"shift":0},
      {"t":11.6,"pos":[295,915,-1560],"fov":56,"shift":0},
      {"t":12.9,"pos":[310,880,-1390],"fov":56,"shift":0},
      {"t":14.2,"pos":[215,780,-1210],"look":{"ahead":1.6},"fov":56,"shift":0},
      {"t":16,"pos":[10,655,-880],"look":{"ahead":1.6},"fov":56,"shift":0},
      {"t":17.8,"pos":[-168,548,-560],"look":{"ahead":1.4},"fov":54,"shift":0},
      {"t":19.4,"pos":[-262,489,-318],"fov":53,"shift":0},
      {"t":20.3,"pos":[-290,472.6,-249.6],"look":{"point":[-420,469,-248]},"fov":55,"shift":0},
      {"t":21.3,"pos":[-302.4,470,-245.2],"fov":57,"shift":0.04},
      {"t":23.6,"pos":[-308.4,469.65,-242.6],"look":{"point":[-165.6,497,-825.2]},"fov":54,"shift":0.12}
    ] }
  ]
}
~~~~~

#### FILE: src/core/city/scene/data/moods.json
~~~~~json
{
  "dusk": {
    "sunDir": [0.74,0.115,0.46],
    "sun": [1,0.52,0.34],
    "sunPower": 6,
    "zenith": [0.01,0.13,0.2],
    "horizon": [0.3,0.32,0.4],
    "glow": [1,0.56,0.3],
    "cloudLit": [2.5,1.42,0.8],
    "cloudShade": [0.075,0.125,0.215],
    "cloudCover": 0.5,
    "haze": [0.08,0.102,0.19],
    "hazeSun": [0.52,0.33,0.21],
    "hazeDensity": 0.0006666666666666666,
    "mist": [3.1,1.6,0.45],
    "mistDensity": 0.0011111111111111111,
    "street": [1.25,0.72,0.3],
    "lamps": 1,
    "lit": 0.3,
    "sky": 2.3,
    "exposure": 0.9,
    "wet": 0,
    "shaft": 0.22,
    "stars": 0,
    "rain": 0.65,
    "indoor": 0.8,
    "herald": [2.5,0.62,1.4],
    "cool": [0.6,0.95,1.35]
  },
  "day": {
    "sunDir": [0.62,0.66,0.42],
    "sun": [1,0.9,0.76],
    "sunPower": 11,
    "zenith": [0.045,0.24,0.6],
    "horizon": [0.4,0.72,0.92],
    "glow": [0.9,0.85,0.75],
    "cloudLit": [2.7,2.65,2.5],
    "cloudShade": [0.42,0.52,0.66],
    "cloudCover": 0.36,
    "haze": [0.27,0.47,0.64],
    "hazeSun": [0.74,0.74,0.68],
    "hazeDensity": 0.0002941176470588235,
    "mist": [0.52,0.6,0.64],
    "mistDensity": 0.0011111111111111111,
    "street": [0.5,0.42,0.34],
    "lamps": 0,
    "lit": 0.04,
    "sky": 1.7,
    "exposure": 0.8,
    "wet": 0,
    "shaft": 0.16,
    "stars": 0,
    "rain": 0,
    "indoor": 0.42,
    "herald": [1.15,0.8,0.15],
    "cool": [1,1,1]
  },
  "night": {
    "sunDir": [-0.45,0.6,0.5],
    "sun": [0.35,0.5,1],
    "sunPower": 0.5,
    "zenith": [0.004,0.012,0.036],
    "horizon": [0.018,0.05,0.14],
    "glow": [0.05,0.1,0.25],
    "cloudLit": [0.13,0.2,0.4],
    "cloudShade": [0.03,0.028,0.044],
    "cloudCover": 0.5,
    "haze": [0.01,0.028,0.08],
    "hazeSun": [0.022,0.052,0.13],
    "hazeDensity": 0.0005263157894736842,
    "mist": [2.3,1.02,0.24],
    "mistDensity": 0.0011111111111111111,
    "street": [0.8,0.38,0.12],
    "lamps": 1.1,
    "lit": 0.36,
    "sky": 1.9,
    "exposure": 1.3,
    "wet": 0.45,
    "shaft": 0.5,
    "stars": 1,
    "rain": 1,
    "indoor": 1,
    "herald": [1.75,0.62,1.4],
    "cool": [0.9,1,1.1]
  }
}
~~~~~

#### FILE: src/core/city/about/map/map.json
~~~~~json
{
  "home": [72.8777,19.076],
  "states": { "grid": 0.02, "regions": [
    ["Andaman & Nicobar Island",[1048,-616,1039,-597,1050,-594],[1042,-584,1038,-592,1042,-584],[1030,-551,1030,-551,1032,-542],[983,-428,975,-415,984,-411],[994,-345,993,-350,994,-351,992,-369,992,-369,988,-378,982,-361],[994,-351,993,-350,994,-345,1001,-341],[1001,-309,1001,-338,991,-337,993,-320,995,-320,995,-320,993,-320,996,-309,1000,-310,1001,-309],[1000,-310,996,-309,998,-283,1008,-275]],
    ["Andhra Pradesh",[595,0,574,-26,574,-26,518,-73,518,-73,478,-96,469,-107,472,-126,454,-134,454,-134,423,-135,406,-166,406,-166,381,-161,358,-193,370,-276,356,-277,344,-293,325,-288,314,-303,292,-300,280,-322,268,-316,285,-295,274,-286,277,-275,261,-272,255,-256,230,-270,216,-258,207,-267,201,-246,226,-259,231,-240,203,-241,205,-230,194,-224,195,-200,210,-204,215,-195,207,-162,232,-158,263,-162,277,-149,295,-152,318,-141,320,-125,354,-122,366,-101,385,-115,376,-100,398,-102,426,-86,444,-59,470,-54,480,-27,488,-42,496,-31,510,-34,524,-7,524,-7,538,4,561,-16,586,3]],
    ["Arunanchal Pradesh",[1118,380,1116,398,1157,414,1144,432,1155,444,1147,445,1068,428,1037,394,962,391,957,420,939,420,934,439,984,437,990,452,1018,463,1023,478,1053,480,1088,514,1129,498,1160,519,1176,509,1162,500,1165,491,1183,500,1187,486,1170,466,1226,456,1226,441,1201,427,1215,402,1192,415,1172,411]],
    ["Assam",[1116,398,1065,369,1055,342,1046,337,1045,344,1023,323,1030,311,1006,266,994,272,983,255,971,259,968,271,978,298,996,310,989,326,965,329,971,350,947,352,940,341,935,348,917,332,903,344,862,344,849,320,842,354,849,381,874,391,962,391,1037,394,1068,428,1147,445,1155,444,1144,432,1157,414]],
    ["Bihar",[762,373,771,364,748,347,760,320,746,319,746,307,735,314,723,307,709,277,687,276,680,265,647,287,639,275,611,265,596,273,581,261,558,278,531,272,524,306,548,319,548,319,561,332,588,333,557,353,566,362,552,372,577,380,559,391,549,413,564,422,587,413,588,399,617,384,637,390,648,375,658,380,693,367,710,376,723,364,751,371,758,364]],
    ["Chandigarh",[198,584,198,580,191,584]],
    ["Chhattisgarh",[557,172,537,156,529,129,529,129,516,103,488,104,474,91,476,49,492,46,491,38,450,49,468,-8,433,-40,426,-63,408,-64,405,-45,393,-45,393,-33,370,-18,376,9,401,20,376,36,388,76,378,101,389,113,412,168,437,173,464,203,466,213,435,224,436,241,482,235,497,244,510,240,523,251,545,226,557,228,558,203,576,193]],
    ["Dadara & Nagar Havelli",[16,52,4,57,7,61,7,61]],
    ["Goa",[62,-171,73,-190,61,-209,41,-168]],
    ["Gujarat",[-228,237,-231,231,-230,236,-229,236],[-221,243,-221,240,-223,239,-224,240,-226,239,-225,242],[-221,240,-221,243,-222,245],[-222,245,-225,242,-226,239,-228,237,-229,236,-230,236,-231,231],[-3,159,-3,159,-25,162,-25,162,-32,149,-30,150,-30,150,-32,149,-31,133,-31,133,-45,102,-90,83,-117,86,-197,162,-136,174,-119,200,-159,183,-214,208,-214,208,-220,226,-207,238,-218,236,-218,237,-206,245,-206,261,-143,255,-114,267,-115,259,-102,258,-88,266,-89,281,-42,282,-8,264,11,271,18,264,10,255,27,249,25,234,72,199,80,189,75,178,58,173,70,166,60,164,63,144,46,137,45,127,72,121,35,104,47,100,53,83,39,74,29,82,27,56,16,52,7,61,7,61,4,57,-7,53,-4,65,-2,70,-2,94,-14,109,-12,127,-2,130,-17,129,-12,144,-19,141,-17,154]],
    ["Haryana",[236,565,212,533,216,489,198,474,223,471,233,443,220,436,201,430,200,457,184,445,170,455,165,436,153,442,157,449,157,449,157,460,134,477,126,509,86,513,83,543,111,542,118,523,129,536,159,533,169,539,167,554,183,550,193,567,202,564,198,580,198,584,195,591]],
    ["Himachal Pradesh",[276,672,296,646,292,622,302,609,304,601,275,611,251,604,241,584,247,572,235,566,236,565,195,591,175,618,165,611,152,644,136,650,154,667,151,675,147,693,196,709,223,687,243,695,258,675,276,684]],
    ["Jammu & Kashmir",[276,672,276,684,258,675,243,695,223,687,196,709,147,693,151,675,123,663,90,671,91,688,74,684,38,701,27,770,63,802,43,807,45,822,26,824,10,841,-17,842,-16,857,10,881,49,881,41,892,59,887,90,900,102,892,123,899,146,874,196,849,196,839,224,832,225,820,255,819,254,827,318,846,371,826,360,782,332,770,327,747,301,745,311,731,302,728,304,715,329,709,323,697,337,683,306,663,295,681]],
    ["Jharkhand",[746,307,755,290,741,254,718,248,714,236,696,238,671,217,664,225,649,219,650,204,683,196,677,185,701,161,693,157,658,175,652,145,627,154,618,146,605,151,610,170,571,163,557,172,576,193,558,203,557,228,545,226,523,251,531,272,558,278,581,261,596,273,611,265,639,275,647,287,680,265,687,276,709,277,723,307,735,314]],
    ["Karnataka",[234,-39,239,-56,228,-75,241,-80,225,-93,230,-124,218,-130,236,-137,232,-158,207,-162,215,-195,210,-204,195,-200,194,-224,205,-230,203,-241,231,-240,226,-259,201,-246,207,-267,216,-258,230,-270,255,-256,261,-272,277,-275,274,-286,285,-295,268,-316,253,-309,236,-320,230,-343,245,-348,228,-366,178,-370,133,-344,123,-324,99,-316,91,-282,91,-282,71,-224,71,-224,62,-212,62,-212,61,-209,73,-190,62,-171,75,-161,75,-161,81,-143,73,-134,73,-134,69,-127,88,-125,102,-107,140,-106,138,-80,175,-88,173,-74,191,-70,204,-44,223,-31]],
    ["Kerala",[178,-370,168,-378,184,-387,178,-394,193,-393,189,-407,202,-415,198,-439,221,-443,215,-473,227,-479,211,-539,184,-509,158,-428,158,-428,99,-316,123,-324,133,-344]],
    ["Madhya Pradesh",[497,244,482,235,436,241,435,224,466,213,464,203,437,173,412,168,389,113,366,128,333,123,319,132,301,120,275,127,236,114,230,135,196,126,189,108,170,100,161,115,119,116,85,129,78,148,63,144,60,164,70,166,58,173,75,178,80,189,72,199,92,206,83,214,103,228,106,248,92,271,96,286,106,281,99,287,99,287,115,299,124,298,119,290,127,291,119,290,117,282,146,284,153,273,143,266,148,250,129,245,135,236,155,243,166,263,201,253,197,273,210,274,196,287,200,298,227,307,222,318,186,315,180,332,267,388,294,386,313,368,297,327,271,314,279,302,265,290,267,272,296,255,305,264,278,310,297,318,299,319,297,318,299,319,305,315,297,311,297,311,313,302,324,310,324,310,328,301,349,301,370,317,378,305,370,298,382,300,382,300,398,306,397,293,413,291,422,304,422,304,436,305,471,277,495,278,489,253]],
    ["Manipur",[1090,319,1085,307,1094,299,1064,239,1023,249,1005,252,1006,266,1030,311,1036,306,1045,323,1071,321,1085,331]],
    ["Meghalaya",[978,298,957,306,878,303,848,311,849,320,862,344,903,344,917,332,935,348,940,341,947,352,971,350,965,329,989,326,996,310]],
    ["Mizoram",[1006,266,1005,252,1023,249,1026,203,1013,199,1016,159,1006,145,991,154,986,147,970,232,971,259,983,255,994,272]],
    ["Nagaland",[1118,380,1109,368,1109,334,1090,319,1085,331,1071,321,1045,323,1036,306,1030,311,1023,323,1045,344,1046,337,1055,342,1065,369,1116,398]],
    ["NCT of Delhi",[216,489,223,471,198,474]],
    ["Puducherry",[349,-404,349,-412,342,-405],[342,-354,348,-356,345,-361,344,-362,344,-361,345,-361,344,-361,341,-359,341,-359,342,-354]],
    ["Punjab",[195,591,198,584,191,584,198,580,202,564,193,567,183,550,167,554,169,539,159,533,129,536,118,523,111,542,83,543,51,545,55,556,53,571,91,600,82,603,89,619,80,632,120,652,123,663,151,675,154,667,136,650,152,644,165,611,175,618]],
    ["Rajasthan",[83,543,86,513,126,509,134,477,157,460,157,449,157,449,153,442,165,436,170,455,184,445,200,457,201,430,220,436,240,406,231,401,244,397,228,384,244,393,267,388,180,332,186,315,222,318,227,307,200,298,196,287,210,274,197,273,201,253,166,263,155,243,135,236,129,245,148,250,143,266,153,273,146,284,117,282,119,290,127,289,119,290,124,298,115,299,99,287,99,287,106,281,96,286,92,271,106,248,103,228,83,214,92,206,72,199,25,234,27,249,10,255,18,264,11,271,-8,264,-42,282,-89,281,-110,330,-131,332,-139,343,-135,374,-168,383,-164,405,-125,447,-114,447,-105,432,-49,444,-28,481,4,498,26,544,55,556,51,545]],
    ["Sikkim",[794,404,757,407,763,444,788,453,801,441,795,424,803,413]],
    ["Tamil Nadu",[341,-359,344,-361,345,-361,344,-361,344,-362,345,-361,344,-362,349,-404,342,-405,349,-412,350,-439,323,-439,302,-474,315,-490,267,-502,260,-535,234,-550,211,-539,227,-479,215,-473,221,-443,198,-439,202,-415,189,-407,193,-393,178,-394,184,-387,168,-378,178,-370,228,-366,245,-348,230,-343,236,-320,253,-309,268,-316,280,-322,292,-300,314,-303,325,-288,344,-293,356,-277,370,-276,369,-315,348,-356,342,-354,342,-354,341,-359]],
    ["Telangana",[370,-18,393,-33,393,-45,405,-45,408,-64,426,-63,444,-59,426,-86,398,-102,376,-100,385,-115,366,-101,354,-122,320,-125,318,-141,295,-152,277,-149,263,-162,232,-158,236,-137,218,-130,230,-124,225,-93,241,-80,228,-75,239,-56,234,-39,254,-12,244,-2,249,11,266,8,272,19,272,42,316,19,318,27,347,25,355,16,351,-12]],
    ["Tripura",[968,271,971,259,970,232,954,233,948,201,937,193,914,226,925,251,952,253]],
    ["Uttar Pradesh",[360,488,451,439,491,432,493,421,549,413,559,391,577,380,552,372,566,362,557,353,588,333,561,332,548,319,548,319,524,306,531,272,523,251,510,240,497,244,489,253,495,278,471,277,436,305,422,304,422,304,413,291,397,293,398,306,382,300,382,300,370,298,378,305,370,317,349,301,328,301,324,310,324,310,313,302,297,311,297,311,305,315,299,319,297,318,299,319,297,318,278,310,305,264,296,255,267,272,265,290,279,302,271,314,297,327,313,368,294,386,267,388,244,393,228,384,244,397,231,401,240,406,220,436,233,443,223,471,216,489,212,533,236,565,235,566,253,558,242,539,254,525,276,535,327,489]],
    ["Uttarakhand",[360,488,327,489,276,535,254,525,242,539,253,558,235,566,247,572,241,584,251,604,275,611,304,601,302,609,310,620,328,598,349,595,369,583,367,575,408,558,375,534]],
    ["West Bengal",[767,134,770,134,769,124],[774,139,774,136,769,136,772,139],[799,139,800,139,798,135],[776,136,776,140,777,141],[805,141,805,140,800,139,799,139],[808,149,806,145,805,149],[805,150,804,149,805,148,806,145],[807,154,809,153,808,149,805,149,805,148,804,149,805,150,805,156],[793,156,796,155,793,153,792,146,789,147],[798,156,800,155,798,155,793,153,798,155],[809,153,807,154,805,156,804,158,803,159,804,165,805,166],[801,174,799,168,798,171],[805,166,804,165,801,163,801,174],[794,404,813,387,849,381,842,354,834,345,814,353,805,369,809,358,794,362,794,362,776,377,782,364,765,354,761,338,807,310,778,307,776,293,757,280,792,261,793,246,793,246,784,228,796,221,792,209,806,207,801,174,798,171,799,168,797,168,797,168,799,168,801,163,803,159,804,158,800,155,798,156,798,155,796,155,793,156,788,157,788,157,787,143,777,141,776,140,776,136,774,136,774,139,772,139,769,136,770,134,767,134,766,156,750,168,766,152,759,147,759,147,731,126,693,157,701,161,677,185,683,196,650,204,649,219,664,225,671,217,696,238,714,236,718,248,741,254,755,290,746,307,746,319,760,320,748,347,771,364,762,373,757,407]],
    ["Odisha",[693,157,731,126,703,114,705,86,696,83,709,82,693,66,693,66,674,44,628,28,595,0,586,3,561,-16,538,4,524,-7,524,-7,510,-34,496,-31,488,-42,480,-27,470,-54,444,-59,426,-63,433,-40,468,-8,450,49,491,38,492,46,476,49,474,91,488,104,516,103,529,129,529,129,537,156,557,172,571,163,610,170,605,151,618,146,627,154,652,145,658,175]]
  ] },
  "districts": { "grid": 0.01, "regions": [
    ["Ahmadnagar",[180,87,171,71,184,71,191,57,232,52,248,42,247,33,260,35,267,25,253,11,261,3,251,0,253,6,246,8,249,0,241,1,246,-9,234,3,230,-6,220,-2,223,5,206,5,208,-10,194,-11,228,-43,230,-34,238,-36,252,-25,271,-38,244,-56,226,-55,220,-65,196,-74,184,-58,177,-63,168,-58,160,-35,131,-6,133,5,144,13,128,13,116,17,112,28,90,31,74,51,90,55,101,68,106,60,124,57,150,73,137,86,141,91]],
    ["Akola",[474,168,456,159,459,153,446,150,452,143,442,134,431,137,426,131,415,137,394,120,382,128,391,153,385,162,389,178,381,184,393,188,391,211,429,216,426,179,460,180]],
    ["Amravati",[556,242,557,233,537,225,520,228,518,216,527,206,527,188,544,174,540,162,516,159,505,148,502,155,489,146,478,149,474,168,460,180,426,179,429,216,391,211,379,220,375,226,391,239,392,252,440,268,460,269,467,262,473,246,454,245,461,230,507,231,550,254]],
    ["Aurangabad",[301,149,297,141,302,137,286,134,290,126,281,123,271,103,279,86,271,56,278,49,273,31,260,35,247,33,248,42,232,52,191,57,184,71,171,71,180,87,185,111,195,117,205,108,206,119,224,127,238,150,248,152,258,144,283,159,288,150,297,149,299,155]],
    ["Bhandara",[704,245,692,230,696,218,699,217,696,218,699,217,715,215,721,207,721,197,708,194,699,180,709,161,706,159,688,166,682,156,663,163,666,177,678,188,662,207,668,208,670,221,657,238,667,247,686,253]],
    ["Bid",[273,31,304,31,304,22,315,26,315,21,333,20,349,16,344,4,356,2,360,-12,371,-13,385,-33,376,-52,382,-58,376,-55,373,-62,340,-52,271,-38,252,-25,238,-36,230,-34,228,-43,194,-11,208,-10,206,5,223,5,220,-2,230,-6,234,3,246,-9,241,1,249,0,246,8,253,6,251,0,261,3,253,11,267,25,260,35]],
    ["Buldana",[391,211,393,188,381,184,389,178,385,162,391,153,382,128,394,120,388,105,375,101,377,79,366,77,362,84,349,85,322,78,309,92,332,122,321,129,315,121,305,123,306,142,316,148,313,157,311,168,324,182,321,187,329,196,347,187,351,200,361,212,375,211,379,220]],
    ["Chandrapur",[706,159,712,114,703,107,711,95,689,90,691,52,660,42,637,54,632,38,608,48,610,57,599,58,597,68,607,67,627,82,609,113,592,122,597,136,624,137,635,151,663,163,682,156,688,166]],
    ["Dhule",[233,234,226,231,223,216,207,215,199,203,212,167,194,156,177,162,179,170,169,176,151,176,151,176,106,176,97,192,124,214,161,216,162,235,181,233,189,254,218,249]],
    ["Garhchiroli",[769,174,771,160,761,154,775,153,775,125,751,117,751,108,763,107,768,99,765,86,754,86,763,80,752,72,761,70,765,76,780,62,779,54,801,45,802,38,792,35,797,28,788,21,773,24,770,33,761,27,740,-7,748,-26,737,-31,738,-37,724,-39,702,-24,706,-3,699,-4,699,3,707,9,710,33,691,52,689,90,711,95,703,107,712,114,706,159,709,161,737,158,745,174]],
    ["Gondiya",[769,174,745,174,737,158,709,161,699,180,708,194,721,197,721,207,715,215,699,217,696,218,699,217,696,218,692,230,704,245,733,256,750,244,753,230,779,226,756,202,755,193,759,185,767,186]],
    ["Hingoli",[441,83,442,82,442,82,458,61,462,39,451,26,437,24,428,0,423,3,414,21,405,17,401,27,411,40,407,55,400,54,397,63,391,59,391,65,388,61,380,77,412,94,422,86,433,92]],
    ["Jalgaon",[351,200,347,187,329,196,321,187,324,182,311,168,313,157,301,149,299,155,297,149,288,150,283,159,258,144,248,152,238,150,224,127,206,119,198,121,188,145,194,156,212,167,199,203,207,215,223,216,226,231,233,234,322,230,329,201]],
    ["Jalna",[366,77,358,67,356,46,341,36,333,20,315,21,315,26,304,22,304,31,273,31,278,49,271,56,279,86,271,103,281,123,290,126,286,134,302,137,297,141,301,149,313,157,316,148,306,142,305,123,315,121,321,129,332,122,309,92,322,78,349,85,362,84]],
    ["Kolhapur",[182,-236,181,-247,171,-252,159,-241,150,-255,140,-257,140,-257,148,-267,145,-281,154,-279,163,-289,161,-299,149,-301,159,-303,153,-322,146,-322,148,-330,133,-330,119,-324,116,-332,121,-306,110,-298,97,-299,97,-299,97,-292,108,-288,100,-280,103,-275,96,-276,98,-243,84,-225,87,-217,87,-217,96,-202,83,-191,97,-192,119,-217,164,-222]],
    ["Latur",[412,-25,417,-39,430,-37,428,-43,439,-47,440,-60,439,-62,439,-66,423,-92,405,-93,404,-116,386,-118,373,-104,355,-105,340,-94,344,-75,332,-68,339,-66,340,-52,373,-62,376,-55,382,-58,376,-52,385,-33]],
    ["Nagpur",[667,247,657,238,670,221,668,208,662,207,678,188,666,177,663,163,635,151,589,182,560,214,537,225,557,233,556,242,606,241,604,249,604,249,634,257,636,265,662,260]],
    ["Nanded",[544,84,549,68,540,59,544,38,531,34,531,17,502,25,497,1,489,-1,489,-9,507,-25,496,-27,485,-41,486,-52,472,-53,471,-63,465,-63,470,-77,459,-81,448,-76,454,-69,450,-63,439,-66,439,-62,440,-60,439,-47,428,-43,430,-37,417,-39,412,-25,407,-15,415,-14,423,3,428,0,437,24,451,26,462,39,458,61,487,45,482,36,496,36,503,46,519,39,532,55,498,67,501,80]],
    ["Nandurbar",[189,254,181,233,162,235,161,216,124,214,97,192,93,201,73,208,73,208,94,209,95,219,107,222,107,233,119,240,145,242,143,249,97,243,90,255,101,263,93,275,116,285,141,286,157,295,165,283,163,265]],
    ["Nashik",[194,156,188,145,198,121,206,119,205,108,195,117,185,111,180,87,141,91,137,86,150,73,124,57,106,60,101,68,90,55,74,51,54,76,57,91,40,97,37,105,42,113,54,113,50,131,61,146,52,157,57,164,86,149,96,155,94,162,107,167,106,176,151,176,151,176,169,176,179,170,177,162]],
    ["Osmanabad",[340,-52,339,-66,332,-68,344,-75,340,-94,355,-105,373,-104,386,-118,391,-125,381,-140,368,-131,355,-143,342,-135,327,-138,323,-130,313,-133,314,-125,298,-121,297,-108,310,-111,314,-104,301,-71,285,-64,284,-74,266,-94,255,-90,253,-75,241,-66,244,-56,271,-38]],
    ["Parbhani",[377,79,380,77,388,61,391,65,391,59,397,63,400,54,407,55,411,40,401,27,405,17,414,21,423,3,415,-14,407,-15,412,-25,385,-33,371,-13,360,-12,356,2,344,4,349,16,333,20,341,36,356,46,358,67,366,77]],
    ["Pune",[196,-74,196,-83,223,-86,222,-96,229,-97,214,-111,226,-111,214,-118,183,-105,102,-89,98,-104,78,-105,72,-97,78,-90,65,-89,50,-59,50,-59,44,-51,51,-38,45,-37,58,-11,68,-6,65,5,82,18,80,23,92,25,90,31,112,28,116,17,128,13,144,13,133,5,131,-6,160,-35,168,-58,177,-63,184,-58]],
    ["Raigarh",[65,5,68,-6,58,-11,45,-37,51,-38,44,-51,50,-59,50,-59,65,-89,78,-90,72,-97,78,-105,66,-119,69,-120,66,-119,50,-119,41,-101,15,-111,14,-105,14,-105,5,-86,8,-74,-4,-23,8,-9,17,-6,19,4,39,-1]],
    ["Ratnagiri",[69,-120,70,-137,81,-139,87,-153,77,-168,82,-181,83,-191,96,-202,87,-217,87,-217,84,-225,98,-243,60,-258,46,-252,52,-246,45,-244,40,-218,46,-211,38,-206,43,-200,31,-178,37,-176,29,-167,25,-124,15,-111,41,-101,50,-119,66,-119]],
    ["Sangli",[273,-177,279,-212,269,-207,261,-213,240,-212,235,-223,221,-213,206,-213,204,-230,182,-236,164,-222,119,-217,97,-192,83,-191,82,-181,115,-198,137,-194,142,-165,162,-169,173,-163,180,-169,181,-159,195,-161,203,-145,211,-153,207,-158,216,-158,213,-171,197,-187,204,-195,204,-195,231,-181,242,-193,241,-186,253,-189,254,-181,264,-184]],
    ["Satara",[183,-105,173,-123,200,-135,203,-145,195,-161,181,-159,180,-169,173,-163,162,-169,142,-165,137,-194,115,-198,82,-181,77,-168,87,-153,81,-139,70,-137,69,-120,66,-119,78,-105,98,-104,102,-89]],
    ["Sindhudurg",[98,-243,96,-276,103,-275,100,-280,108,-288,97,-292,97,-299,97,-299,110,-298,121,-306,116,-332,119,-324,133,-330,114,-347,99,-328,80,-335,61,-310,51,-272,51,-272,53,-267,59,-266,53,-267,46,-252,60,-258]],
    ["Solapur",[244,-56,241,-66,253,-75,255,-90,266,-94,284,-74,285,-64,301,-71,314,-104,310,-111,297,-108,298,-121,314,-125,313,-133,323,-130,327,-138,342,-135,355,-143,345,-148,353,-173,329,-173,330,-178,329,-173,305,-175,302,-167,290,-170,276,-160,273,-177,264,-184,254,-181,253,-189,241,-186,242,-193,231,-181,204,-195,204,-195,197,-187,213,-171,216,-158,207,-158,211,-153,203,-145,200,-135,173,-123,183,-105,214,-118,226,-111,214,-111,229,-97,222,-96,223,-86,196,-83,196,-74,220,-65,226,-55]],
    ["Thane",[37,105,40,97,57,91,54,76,74,51,90,31,92,25,80,23,82,18,65,5,39,-1,19,4,17,-6,8,-9,10,10,-10,19,-21,68,-16,75,-22,73,-23,86,-17,89,-11,82,-17,102,-2,115,8,114,17,99]],
    ["Wardha",[537,225,560,214,589,182,635,151,624,137,597,136,592,122,583,123,577,136,563,144,540,149,540,162,544,174,527,188,527,206,518,216,520,228]],
    ["Washim",[478,149,481,144,469,125,479,117,478,100,470,95,465,102,449,103,441,83,433,92,422,86,412,94,380,77,377,79,375,101,388,105,394,120,415,137,426,131,431,137,442,134,452,143,446,150,459,153,456,159,474,168]],
    ["Yavatmal",[540,162,540,149,563,144,577,136,583,123,592,122,609,113,627,82,607,67,597,68,562,72,544,84,501,80,498,67,532,55,519,39,503,46,496,36,482,36,487,45,458,61,442,82,442,82,441,83,449,103,465,102,470,95,478,100,479,117,469,125,481,144,478,149,489,146,502,155,505,148,516,159]]
  ] },
  "wards": { "grid": 0.0005, "regions": [
    ["A",[-62,-256,-69,-281,-67,-294,-74,-285,-83,-296,-75,-297,-80,-299,-75,-309,-66,-301,-66,-301,-75,-311,-86,-305,-105,-337,-111,-331,-120,-338,-120,-347,-120,-347,-128,-361,-137,-364,-146,-355,-148,-340,-111,-291,-108,-269,-88,-257]],
    ["B",[-57,-225,-59,-236,-56,-237,-54,-236,-54,-236,-56,-237,-59,-236,-62,-256,-88,-257,-91,-228,-78,-222]],
    ["C",[-88,-257,-108,-269,-118,-253,-105,-246,-103,-229,-91,-228]],
    ["D",[-103,-229,-105,-246,-118,-253,-139,-242,-171,-272,-172,-253,-144,-193,-132,-196,-109,-191,-118,-214,-105,-216]],
    ["E",[-55,-192,-44,-196,-57,-198,-44,-201,-57,-202,-47,-204,-48,-208,-56,-206,-49,-213,-54,-213,-55,-220,-55,-220,-57,-225,-78,-222,-91,-228,-103,-229,-105,-216,-118,-214,-109,-191,-89,-176,-73,-176,-70,-186]],
    ["F/S",[-16,-137,-33,-146,-32,-163,-42,-168,-33,-189,-40,-195,-55,-192,-70,-186,-73,-176,-89,-176,-89,-152,-83,-137,-70,-118,-43,-131,-29,-121]],
    ["G/S",[-102,-113,-83,-137,-89,-152,-89,-176,-109,-191,-132,-196,-144,-193,-133,-172,-133,-150,-122,-127,-127,-99,-117,-106,-116,-115]],
    ["F/N",[1,-56,7,-80,-1,-104,13,-121,15,-136,0,-129,-16,-137,-29,-121,-43,-131,-70,-118,-21,-47]],
    ["G/N",[-21,-47,-70,-118,-83,-137,-102,-113,-88,-102,-80,-85,-83,-57,-79,-56,-69,-50,-28,-47]],
    ["N",[130,78,140,55,143,16,157,-25,129,-39,118,-14,101,0,89,-2,83,-16,68,-22,63,-11,50,-5,35,-9,30,-16,33,30,44,36,44,46,61,64,81,82,76,58,85,53,96,70,111,66]],
    ["R/C",[-85,347,-57,324,-40,322,-37,327,-27,322,0,326,32,347,42,344,62,314,67,300,59,269,65,263,63,253,49,251,9,283,1,276,-63,272,-84,279,-148,276,-141,289,-166,299,-191,297,-195,284,-203,298,-194,310,-197,324,-187,378,-176,371,-156,373,-154,366,-119,341,-101,338]],
    ["S",[167,117,163,113,166,100,150,72,143,70,130,78,111,66,96,70,85,53,76,58,81,82,61,64,51,83,36,91,36,97,14,105,26,119,33,132,44,127,82,130,100,156,102,181,109,182,138,169,139,162,158,157,154,151,168,145,158,133]],
    ["T",[167,117,158,133,168,145,154,151,158,157,139,162,138,169,109,182,102,181,100,156,82,130,44,127,33,132,32,155,23,162,29,176,43,200,45,218,49,251,63,253,65,263,72,265,79,280,89,281,116,259,115,236,128,223,155,218,172,201,181,204,185,199,191,205,204,186,196,153]],
    ["K/W",[-55,135,-70,29,-78,28,-79,21,-95,19,-104,8,-109,13,-102,34,-119,92,-145,126,-165,111,-181,108,-178,137,-159,134,-159,127,-153,125,-133,160,-128,155,-116,160,-111,149,-99,156,-69,149]],
    ["R/N",[32,347,0,326,-27,322,-37,327,-40,322,-57,324,-85,347,-78,352,-84,365,-78,380,-54,388,-23,381,-18,370,-3,369,8,356]],
    ["M/E",[157,-25,165,-30,164,-56,148,-90,123,-102,112,-101,72,-156,54,-164,55,-138,42,-133,40,-96,32,-70,42,-60,63,-61,69,-38,60,-31,68,-22,83,-16,89,-2,101,0,118,-14,129,-39]],
    ["M/W",[68,-22,60,-31,69,-38,63,-61,42,-60,32,-70,40,-96,42,-133,55,-138,54,-164,38,-161,20,-169,15,-136,13,-121,-1,-104,7,-80,1,-56,30,-16,35,-9,50,-5,63,-11]],
    ["H/E",[-15,11,-4,6,-13,0,-9,-24,-28,-47,-69,-50,-74,-9,-70,29,-57,26,-40,37,-35,34,-40,25,-36,23,-38,13]],
    ["K/E",[26,119,14,105,22,92,16,85,19,66,4,51,3,20,-15,11,-38,13,-36,23,-40,25,-35,34,-40,37,-57,26,-70,29,-55,135]],
    ["P/S",[29,176,23,162,32,155,33,132,26,119,-55,135,-69,149,-99,156,-111,149,-116,160,-128,155,-133,160,-105,187,-96,205,-82,208,-41,203,-36,197,-7,200,0,181,22,173]],
    ["P/N",[-148,276,-130,259,-110,258,-94,241,-84,250,-70,247,-61,238,-54,238,-53,246,-48,246,-48,236,-35,237,-33,231,-19,236,19,233,36,229,45,218,43,200,29,176,22,173,0,181,-7,200,-36,197,-41,203,-82,208,-96,205,-105,187,-133,160,-153,125,-159,127,-159,134,-178,137,-180,152,-192,164,-188,171,-193,178,-169,192,-162,238,-192,237,-184,256,-195,260,-195,284,-191,297,-166,299,-141,289]],
    ["R/S",[49,251,45,218,36,229,19,233,-19,236,-33,231,-35,237,-48,236,-48,246,-53,246,-54,238,-61,238,-70,247,-84,250,-94,241,-110,258,-130,259,-148,276,-84,279,-63,272,1,276,9,283]],
    ["H/W",[-70,29,-74,-9,-69,-50,-79,-56,-88,-53,-110,-71,-121,-66,-108,-42,-114,-34,-109,13,-104,8,-95,19,-79,21,-78,28]],
    ["L",[61,64,44,46,44,36,33,30,30,-16,1,-56,-21,-47,-28,-47,-9,-24,-13,0,-4,6,-15,11,3,20,4,51,19,66,16,85,22,92,14,105,36,97,36,91,51,83]]
  ] },
  "navi": { "grid": 0.0005, "regions": [
    ["Navi Mumbai",[254,212,264,213,258,228,241,230,238,220,241,217,236,214],[214,198,233,199,240,201,236,210,234,229,229,212,216,205],[240,201,241,198,243,192,250,193,250,196,276,198,278,215,267,209,264,213,254,212,254,205,236,210],[267,161,257,147,261,153,253,149,255,173,254,179,252,186,250,193,276,192,274,170,264,165],[254,179,255,173,253,149,246,145,243,178,243,180,250,179,252,186],[233,199,214,198,211,186,212,186,224,185,227,190,243,191,243,192,241,198,240,201],[243,191,243,180,243,178,235,174,234,179,227,177,224,178,214,178,210,179,211,186,212,186,224,185,227,190],[224,178,227,177,226,172,233,170,234,159,231,159,222,159,209,160,210,179,214,178],[222,159,231,159,230,148,235,148,232,144,209,149,209,160],[267,161,257,147,249,134,249,133,250,128,251,125,257,127,277,138,290,149,276,150,274,158],[249,134,246,132,243,129,246,122,242,120,215,119,213,115,206,121,208,142,217,141,228,131],[235,112,216,109,215,119,242,120,246,122,243,129,246,132,249,134,249,133,250,128,251,122,253,119,252,111,249,114],[340,40,326,40,325,56,307,59,303,56,300,65,291,62,281,63,280,58,278,72,274,73,273,64,267,61,252,111,253,119,251,122,251,125,257,127,277,138,290,149,299,142,309,108,323,109,327,95,336,104,344,62],[235,112,234,98,232,91,227,90,223,89,213,87,204,94,207,97,203,105,206,115,216,109],[241,87,235,78,230,82,223,73,215,74,213,87,223,89,227,90,232,91,234,98,244,99],[247,69,227,70,223,73,230,82,235,78,241,87,248,84],[227,70,247,69,251,57,240,63,244,55,240,54,201,62,204,90,212,88,216,72],[240,54,247,47,243,47,244,44,241,43,227,45,205,48,201,62],[291,62,296,49,299,33,301,21,279,19,280,32,267,61,273,64,274,73,278,72,280,58,281,63],[205,48,227,45,241,43,244,44,243,47,247,47,254,48,256,33,236,31,221,14,215,18],[273,23,270,19,264,7,263,-8,266,-9,269,-17,249,-15,251,7,257,17,263,25],[213,4,222,0,225,3,225,-2,235,-2,235,-8,240,-6,241,7,235,9,240,17,230,23],[198,-10,220,-13,231,-14,235,-8,235,-2,225,-2,225,3,222,0,213,4],[220,-13,231,-14,249,-15,269,-17,248,-24,247,-33,238,-40,237,-37,232,-38,225,-33,210,-45,201,-41,193,-27,198,-10],[279,19,282,-6,266,-9,263,-8,264,7,270,19,273,23],[340,40,340,21,332,5,300,-2,286,-2,286,5,294,9,286,8,285,19,301,21,299,33,296,49,291,62,300,65,303,56,307,59,325,56,326,40],[331,-22,323,-21,312,-27,308,-26,308,-20,301,-26,283,-26,283,-11,293,-10,300,-2,332,5],[238,-40,247,-33,257,-32,259,-26,276,-43,272,-49,276,-52,274,-55,268,-50,265,-54,245,-53,238,-42],[331,-22,335,-39,333,-53,341,-72,330,-81,329,-81,324,-92,314,-82,310,-92,305,-91,304,-86,301,-66,283,-46,283,-26,301,-26,308,-20,308,-26,312,-27,323,-21],[274,-55,280,-58,282,-65,227,-64,220,-51,222,-42,232,-38,237,-37,238,-42,245,-53,265,-54,268,-50],[227,-64,264,-64,264,-68,274,-69,269,-76,260,-75,254,-74,252,-72,243,-66,231,-70],[263,-83,235,-82,231,-74,235,-70,243,-68,252,-72,254,-74,260,-75,269,-76,269,-81],[240,-93,235,-82,263,-83,269,-81,269,-86,274,-87,269,-93,263,-90,259,-94],[286,-111,278,-102,281,-88,274,-87,269,-93,263,-90,259,-94,240,-93,241,-108,261,-110,272,-103,275,-106,270,-109,280,-118],[326,-105,338,-107,332,-108,317,-117,302,-120,300,-103,304,-86,305,-91,310,-92],[324,-92,329,-81,330,-81,341,-72,346,-92,338,-92,331,-95],[338,-92,346,-92,346,-107,343,-107,326,-105,331,-95],[332,-108,317,-117,320,-124,312,-125,314,-129,320,-126,326,-142,335,-138,347,-119,346,-107,343,-107,338,-107],[326,-142,298,-165,251,-164,253,-151,253,-148,268,-136,276,-137,278,-137,290,-135,291,-115,302,-120,302,-133,314,-129,320,-126],[291,-115,290,-135,278,-137,277,-137,279,-133,278,-130,272,-126,276,-122,279,-125,280,-118,286,-111],[241,-108,231,-116,229,-128,233,-136,246,-140,253,-139,262,-134,264,-131,262,-125,268,-123,272,-118,270,-109,275,-106,272,-103,261,-110],[253,-148,253,-151,253,-148,246,-160,236,-155,230,-142,230,-135,233,-136,246,-140,253,-139,262,-134,264,-131,262,-125,268,-123,272,-126,278,-130,279,-133,277,-137,276,-137,268,-136]]
  ] }
}
~~~~~

#### FILE: docs/source/resume.html
~~~~~html
<!doctype html>
<!--
  Source of public/resume.pdf. Edit here, then run `npm run resume`.
  Its facts are the owner's own; the site's are in src/content/content.yaml. Add nothing that is in neither.
  The fonts are read from node_modules, so run `npm ci` first.
-->
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Harshvardhan Singh — Résumé</title>
    <style>
      @font-face {
        font-family: 'Resume Sans';
        font-weight: 400;
        src: url('../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2');
      }
      @font-face {
        font-family: 'Resume Sans';
        font-weight: 400;
        font-style: italic;
        src: url('../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-italic.woff2');
      }
      @font-face {
        font-family: 'Resume Sans';
        font-weight: 600;
        src: url('../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2');
      }
      @font-face {
        font-family: 'Resume Sans';
        font-weight: 700;
        src: url('../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-700-normal.woff2');
      }

      :root {
        --ink: #16181d;
        --accent: #1f3a68;
      }
      @page {
        size: A4;
        margin: 11mm 14mm;
      }
      * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }
      body {
        color: var(--ink);
        background: #fff;
        font: 400 9.2pt/1.37 'Resume Sans', sans-serif;
        /* Ligatures can break words apart when a tracking system extracts the text. */
        font-variant-ligatures: none;
      }
      /* On screen only: show the sheet as it will print. */
      @media screen {
        body {
          width: 210mm;
          padding: 11mm 14mm;
        }
      }
      a {
        color: var(--accent);
        text-decoration: none;
      }
      header {
        text-align: center;
        padding-bottom: 5pt;
        border-bottom: 1.2pt solid var(--accent);
      }
      h1 {
        color: var(--accent);
        font-size: 19pt;
        line-height: 1.2;
      }
      .title {
        font-size: 10.2pt;
        font-style: italic;
      }
      .contact {
        margin-top: 2pt;
        font-size: 8.8pt;
      }
      h2 {
        margin: 7pt 0 3pt;
        padding-bottom: 1pt;
        border-bottom: 0.6pt solid #9aa3b2;
        color: var(--accent);
        font-size: 10pt;
        font-weight: 700;
        text-transform: uppercase;
        break-after: avoid;
      }
      h3 {
        font-size: 9.4pt;
        font-weight: 600;
      }
      h3 span {
        font-weight: 400;
      }
      /* Title on the left, dates at the right edge. */
      .row {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 12pt;
      }
      .date {
        flex: none;
        font-size: 8.8pt;
        font-style: italic;
      }
      .entry + .entry {
        margin-top: 4.5pt;
      }
      ul {
        padding-left: 13pt;
      }
      li {
        margin-top: 1pt;
        padding-left: 1pt;
      }
      strong {
        font-weight: 600;
      }
      .summary {
        margin-top: 6pt;
      }
      .skills p + p {
        margin-top: 1pt;
      }
    </style>
  </head>
  <body>
    <header>
      <h1>Harshvardhan Singh</h1>
      <p class="title">Software Engineer — Systems, Data Processing &amp; Performance Optimization</p>
      <p class="contact">
        <a href="mailto:code.hvs@gmail.com">code.hvs@gmail.com</a> | Mumbai, India |
        <a href="https://github.com/hrsin">github.com/hrsin</a> |
        <a href="https://linkedin.com/in/harshvsingh2027">linkedin.com/in/harshvsingh2027</a> |
        <a href="https://code-hvs.vercel.app">code-hvs.vercel.app</a>
      </p>
    </header>

    <p class="summary">
      Software engineer building reliable, performance-oriented systems where hardware meets
      software: on a Formula Student electric car, from battery firmware through data acquisition to
      driverless perception. Interested in scalable infrastructure, machine learning and
      data-intensive applications.
    </p>

    <section>
      <h2>Skills</h2>
      <div class="skills">
        <p><strong>Software:</strong> Python (Tkinter, data pipelines), Rust, C/C++, Git, Linux &amp; Shell Scripting, React, JavaScript, Node.js, Flutter, Dart</p>
        <p><strong>Embedded &amp; Firmware:</strong> RTOS, STM32CubeIDE, Arduino, SPI/I2C/UART, Mixed-Signal Multi-Layer PCB Design, Altium</p>
        <p><strong>Data &amp; Networking:</strong> CAN Bus / DBC (Vector CANalyzer, CANdb++), asammdf GUI, ROS, SQL</p>
        <p><strong>AI/ML:</strong> PyTorch, NumPy, Pandas, scikit-learn, Data Analysis &amp; Visualization, RAG, Docker, ML fundamentals</p>
      </div>
    </section>

    <section>
      <h2>Experience</h2>

      <div class="entry">
        <div class="row">
          <h3>Lead, Embedded Systems &amp; Driverless Team <span>— Orion Racing India</span></h3>
          <p class="date">Mar 2025 – Sept 2026</p>
        </div>
        <ul>
          <li>Delivered <strong>20x faster processing</strong> and <strong>8x faster inter-node data transfer</strong> by consolidating 5+ 2-layer PCBs into one 6-layer mixed-signal PCB, migrating from Arduino Mega to STM32H753 and integrating CAN FD, USB FS, 2.4 GHz and LoRa.</li>
          <li>Fused MRS1000 LiDAR and stereo-vision camera data into a real-time perception pipeline for the team's first driverless prototype.</li>
          <li>Architected the sensing, control and communication pipeline for the team's 4th and 5th Formula Student EV prototype, coordinating <strong>5+ engineering sub-teams</strong>.</li>
          <li>Reduced cross-team integration issues across the EV prototype's custom ECU and embedded software stack by standardizing ECU hardware–firmware interfaces and integration reviews.</li>
        </ul>
      </div>

      <div class="entry">
        <div class="row">
          <h3>Senior Data Acquisition Engineer <span>— Orion Racing India</span></h3>
          <p class="date">Apr 2024 – Jan 2025</p>
        </div>
        <ul>
          <li>Enabled real-time capture of <strong>190+ sensor channels at 100% uptime</strong> across all FSA 2024 competition days by designing and deploying the vehicle's complete CAN-based DAQ architecture.</li>
          <li>Cut lap analysis time <strong>3x</strong> with automated Python data-filtering, decoding and performance-evaluation pipelines used by the vehicle dynamics team.</li>
          <li>Reduced post-session data prep time by <strong>~60%</strong> by configuring the data logger and writing custom DBC files that translate raw CAN frames into physical values.</li>
        </ul>
      </div>

      <div class="entry">
        <div class="row">
          <h3>Senior BMS Firmware Engineer <span>— Orion Racing India</span></h3>
          <p class="date">Sept 2023 – Apr 2024</p>
        </div>
        <ul>
          <li>Reduced cell faults by <strong>40%</strong> and increased average run time by <strong>25%</strong> with state-estimation and thermal-protection firmware for the vehicle's master/slave battery management system.</li>
          <li>Achieved full compliance with Formula Student rules and passed Technical Inspection at Formula Student Austria with BMS monitoring firmware for cell voltage, temperature and HV battery parameters.</li>
          <li>Cut BMS debugging turnaround by <strong>2.5x</strong> for the electrical and mechanical sub-teams with a Python/Tkinter GUI that decodes CAN-logged data into live voltage, temperature and pack-current visualizations.</li>
        </ul>
      </div>
    </section>

    <section>
      <h2>Projects</h2>
      <div class="entry">
        <h3><a href="https://www.orionracingindia.com/">Orion Racing India</a> Website <span>| React, Node.js, JavaScript, Vercel</span></h3>
        <ul>
          <li>Developed and deployed a responsive React team website on Vercel to showcase engineering projects, support recruitment and strengthen sponsor visibility.</li>
        </ul>
      </div>
      <div class="entry">
        <h3>Verse – Personal Job Tracker <span>| React, Electron, PostgreSQL, Google Gemini</span></h3>
        <ul>
          <li>Designed a secure desktop platform for multi-stage pipeline management, using the Google Gemini LLM to parse complex job postings and user resumes for AI-driven market skill analysis.</li>
        </ul>
      </div>
    </section>

    <section>
      <h2>Education</h2>
      <div class="row">
        <h3>K J Somaiya College of Engineering, Mumbai</h3>
        <p class="date">Aug 2023 – Aug 2027</p>
      </div>
      <p>B.Tech, Electronics and Computer Programming — CGPA: 8.98 / 10 (through Semester 6)</p>
      <p>Honors in Data Science &amp; Machine Learning</p>
    </section>

    <section>
      <h2>Achievements</h2>
      <ul>
        <li><strong>Best Firmware Award, Formula Bharat 2026</strong>, recognizing overall embedded systems and firmware engineering excellence among 40+ national EV teams.</li>
        <li>Led Orion Racing India's Software team at Formula Student Austria 2024, one of only <strong>2 Indian teams</strong> (out of 60+ international entries) to qualify for and complete the Endurance Event, a first for an Indian EV team; directly supported it with visualization and analysis tooling used throughout the competition.</li>
      </ul>
    </section>
  </body>
</html>
~~~~~
