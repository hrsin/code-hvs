# Build a portfolio that is a 3D city, from scratch

**For the owner.** This file has everything about the site except **you**. To use it:

1. Put it in an empty folder.
2. Put what you have about yourself in a folder `owner/` beside it: a résumé, a list of projects, a finished `content.yaml`, notes. The checklist in 0.2 says what is needed.
3. Open Claude Code there in auto mode and send:

   > Build the site described in build-from-scratch.md, all of it. My data is in owner/.

If something needed is missing, you are asked for it once, at the start. After that it builds to the end alone.

If a session ends early, send in the same folder: `Continue the build in docs/BUILD.md from docs/PROGRESS.md.`

Everything below is written to the model that builds.

---

# Part 0. How to work

You are building a production website from an empty folder. This file has every requirement and every decision. It has **no data about the owner**: getting that is your first step (0.1), and the only point where you may stop and ask. After it you work alone, to the end.

Read Parts 0 to 21 in full before writing code. The file is long: read it in slices. Do not read Appendix A line by line; a script unpacks it (0.5). Read only its `content.template.yaml`.

**"The owner"** is the person the site is about.

## 0.1 First of all: the owner's data

This prompt holds **no data about the owner**. The site is made of facts only they can give. So before you write any code:

1. **Look for what is there.** Read the message that started you and everything attached to it, and list the folder this file is in, with an `owner/` folder if there is one. Data may come in any form: a `content.yaml`, a résumé as PDF or Word file, a LinkedIn export, a plain note. Read all of it.
2. **Go through the checklist in 0.2** and mark each item *found*, *can be worked out*, or *missing*.
3. **If every required item is found**, say so in one line and go on. Ask nothing.
4. **If any required item is missing, stop and ask.** Send one message: first what you found, then the missing required items as a checklist to fill in, then the missing optional ones with what you will do without them. Name the forms you accept, and that attaching a résumé may answer most of it. Then end your turn and wait. Do not scaffold, install or build meanwhile.
5. **When the answer comes**, check again. Ask once more only for required items still missing. "I have none" and "skip it" are answers: leave that part of the site out.
6. In the same message ask about contradictions between sources (two dates for one role) and anything that looks private (rule 0.2.4). Do not come back with those later.

After this step you work alone, to the end, with no more questions.

**Never** fill a gap with a guess, an example, a sample person or placeholder text, and never look the owner up on the web to fill it. Reading public pages the owner linked is allowed only if they ask for it.

## 0.2 Checklist: what the site needs from the owner

### 0.2.1 Required

- [ ] **Name**, as it should appear
- [ ] **Professional title**, one line
- [ ] **City and country**, to show publicly
- [ ] **Public email address**
- [ ] **Links:** GitHub, LinkedIn or others, at least one (label and address)
- [ ] **Experience**, for each role: organisation, job title, start and end month (or "now"), what they did, results with numbers where there are any, skills used. Or "none"
- [ ] **Projects**, at least one. For each: name, what it is, the problem, what they did, their part in it, technologies, results, links to a live site or code, and whether it is public, reachable by link only, or private (lab)
- [ ] **Skills**, in groups or as one list
- [ ] **Education**, for each: institution, place, degree, start and end month. Or "none"

### 0.2.2 Optional, with what happens without it

| Item | Without it |
| --- | --- |
| Résumé PDF to offer for download | made from the facts (`npm run resume`) |
| Site address (domain) | `localhost` in dev; asked for in `DEPLOY.md`; see 2.3 |
| Tagline, short summary, the story for About | written by you from the facts, plainly, in the first person |
| Awards and results: title, event, year, what for | the part is left out |
| Grade and honours in education | left out |
| Three headline figures, each from a role or project | the strongest numbers in the facts; fewer than three if there are fewer |
| Three things they are good at | drawn from their results |
| A line for each kind of reader (hiring, working together, using what they build) | written from the facts |
| Which skills are everyday tools | none are set apart |
| Which skills were used in which project or role | only links the facts state |
| Places for the About map: where they live, study or work, city level only | the one public city |
| Own boundary data for the map (GeoJSON) | country outlines from Natural Earth (10.1) |
| The showpiece on the turntable: something from their work, described or pictured | an original streamlined concept car (9.5) |
| Project order, short names (20 characters), accent colours | by date, shortened, chosen by you |
| Monogram | the initials |
| Accent, gold or teal; default time of day | gold; dusk |
| Lab: usernames on GitHub, LeetCode, Stack Overflow (number), Codeforces, dev.to; other numbers kept by hand | a GitHub profile if linked, else none |
| Lab: kinds of time to record; time zone | Work, Study, Exercise, Reading, Rest; the time zone of their city |
| Fields or wording to avoid, tone of voice | plain and factual |

### 0.2.3 Not now: keys and secrets

Never ask for these, and tell the owner not to paste them in the chat. The site is built and tested without them. They enter them in their own settings, as `DEPLOY.md` explains: Resend key, receiving inbox and sender; lab user ID, password hash and secret; Google sign-in keys and address; Neon database; cron secret; GitHub token; Vercel and domain.

### 0.2.4 What stays private

Phone numbers, home addresses, birth dates, identity numbers, and names of other people do not go on the site or into the repository, even if a file has them. If an attached résumé shows one, say so in your one message, and publish the generated résumé instead unless they answer that theirs may be public.

### 0.2.5 Turning it into content

- Save the attachments nowhere in the repository except a résumé approved for download. Add `owner/` to `.gitignore`.
- If they gave a `content.yaml`, it wins over every other source. If its shape differs from the template, convert it and keep every fact and sentence.
- Otherwise copy `docs/content.template.yaml` (Appendix A) to `src/content/content.yaml`, fill it, and remove what they do not have. Every value `REPLACE` must go: the content check fails while one is left.
- Facts, numbers, dates and names exactly as given. You may shorten and correct grammar, not strengthen: "helped build" does not become "led".
- What only the owner can know about a project's story (why, what they learned) stays as a `TODO(owner)` line (4.3), not a question in the chat.
- List in `docs/PROGRESS.md` which texts you wrote yourself, so they can check them.

## 0.3 Working without a supervisor

- **Once the owner's data is complete, never ask a question and never wait for approval.** Where this file is silent, choose what a careful senior engineer would, write one line about it in `docs/DECISIONS.md`, and go on.
- If two statements here conflict: security and privacy win, then accessibility, then content facts, then behaviour, then looks.
- If a package version cannot be installed, take the nearest compatible one and note it. If an API differs from what is written here, read the installed package's own types and docs, and keep the behaviour.
- If something cannot be done on this machine (no graphics card, no network, no browser for a test), do everything else, build the described fallback, and list it in the final report. Never fake a result, a test or a figure.
- **Do not:** push to a remote, deploy, create accounts or databases, send real email, spend money, or put a real secret anywhere. The owner does those from `docs/DEPLOY.md`, which you write. The site must build, run and pass its tests with **no** secret set.
- You may install the listed npm packages and Playwright's browsers, run local servers, and make local git commits.

## 0.4 Surviving interruptions

This is a long build and your context will be summarised or cut. So:

- First action once the data is complete: `git init` if needed, copy this file to `docs/BUILD.md`, unpack (0.5), and write and commit `src/content/content.yaml`, so that the answers outlive this session. Never ask for them again.
- Keep `docs/PROGRESS.md`: the milestones of Part 19 as a checklist, the one in progress, the exact next step, and what is unverified. Update it with every commit.
- One commit for each finished step, in Conventional Commits form. A commit must pass `npm run verify` (from milestone 1 on).
- On resuming: read `docs/PROGRESS.md`, run `git status` and `git log --oneline -10`, finish or stash what was half done, run `npm run verify`, continue.

## 0.5 Unpack the files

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

It must report **18 files**. After that, delete the script. These files are now the source; change them only where this document says so.

## 0.6 Standing rules file

Write a `CLAUDE.md` for later sessions, under 80 lines: the project in one line, the resume steps of 0.4, the architecture rules of Part 3, the content rule, the UX rules of 5.6, the code rules of 3.3, and "run `npm run verify` before each commit".

---

# Part 1. What it is

A portfolio for one person: the owner. The public site is **one city**: a retro-futurist Art Deco metropolis in real-time 3D that the visitor flies through by scrolling, at dusk, by night or by day. Five stops tell who they are. Pages with the full detail open over the city without reloading. A private lab behind a login holds analytics, tools and unreleased projects.

**Information first, the city second.** A visitor came to learn who the owner is. Name, role and the ways to projects, experience, résumé and contact are there within a second and always one click away. Nothing makes them wait for the 3D city; exploring it is for those who want to. The picture always moves, and never stands frozen.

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
3. No fact, number, employer or claim appears that is not in `content.yaml`, and nothing is in there that the owner did not give.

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

`package.json` in Appendix A has exact versions known to work together. Add no other dependency, except the one named in Part 18. Give the package the name of the site.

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
- `stills`, `mist`, `nameplate`: Part 6. `film:clips`, `film:pack`: Part 18.
- `look`: pictures of the scene from any place, for you while you build it (19.1).
- `resume`: builds a one-page A4 résumé from `content.yaml` as plain semantic HTML (name, title, contact line, summary, skills, experience, projects, education, achievements; IBM Plex Sans, no ligatures, so that tracking systems read it) and prints it to `public/resume.pdf` with Playwright's Chromium. Not used when the owner gave a PDF that may be published: then that file is `public/resume.pdf`.
- `map`: writes the About map's outlines (10.1).
- `diagrams`: finds Mermaid fences in the projects' write-ups, renders each once through `npx @mermaid-js/mermaid-cli` to an SVG in `src/content/diagrams/` named by its hash, which is committed and inlined as a labelled figure. A build with a missing one fails and says so. No write-up has one yet, so this needs a test with a made-up fence.
- `github`: refreshes `src/content/activity.json` (10.2).
- `private`: lists which private settings are set, missing or too short, never a value.
- `lab-password`, `invite`: Part 12.
- `db:setup`, `db:sql`: Part 13.

TypeScript scripts run straight in Node (type stripping), so they use relative imports with `.ts` endings and no enums.

## 2.3 Astro and Vite configuration that matters

- `site` is `https://` + `profile.domain` from the content file (`http://localhost:4322` while the domain is `localhost`; `private` and the final report say that it must be set before the site goes live, and a build on Vercel then uses `VERCEL_PROJECT_PRODUCTION_URL`). That one value feeds canonical links, sitemap, robots and cards.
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
      film/    the recorded city, which everybody sees first (Part 18)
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

`src/content/content.yaml` holds every word and fact. You make it from the owner's data and `docs/content.template.yaml` (0.2.5). Its parts: `profile, socials, nav, city, experience, projects, skills, achievements, education, lab, pages, flags`. Short interface labels (Back, Next, field names, menu words) are in components.

- A Vite plugin lets code import one part: `import x from '@content/content.yaml?part=profile'`. Importing the file without `?part=` is a build error: lab projects must never travel into a browser bundle with the flags.
- Projects are the one Astro collection, through a custom loader that reads the same file, because their `body` is Markdown.
- The whole file is checked against the zod schemas at build, at dev start and on each save. Every problem is reported at once as `line 349, projects > #1 > card > accent: must be #rrggbb in lower case`. In dev the last good version stays on screen; a build stops.

## 4.2 Schema rules

- Dates `YYYY-MM`; a period's `end` may be missing or `present`. Shown as `Mar 2025 — Sep 2026` in the city.
- Slugs, anchors and ids are kebab-case and unique. `order` and `card.accent` are unique among projects.
- `category` is free kebab-case words. `city.filters` lists those that narrow the projects, up to five; each public project should have one of them.
- No value may be `REPLACE`, or hold sample text.
- `visibility`: `public` (listed, indexed), `unlisted` (own page, `noindex`, not listed), `lab` (only under `/lab/projects/<slug>`).
- Every public project needs a `card`: name up to 20 characters, tagline up to 100, `visual` from the list in 9.5, `demo` up to 80.
- `city.stats` has up to three entries; each `value` must be a metric of the role or project named in `from`, or the build fails. Tool belt and short names must be real skill names.
- `experience`, `achievements` and `education` may be empty; at least one public project, one skill group and one link are required.
- `usedIn` and a role's `skills` must agree in both directions; `usedIn` names only public projects or role anchors. A unit test checks it.
- Every flag must be listed, and no other.
- Search titles are at most 65 characters with the name added, descriptions at most 165. A unit test checks it.

## 4.3 Owner questions

Paragraphs that start with `TODO(owner)` are questions to the owner. Keep them in the file. Rendered Markdown (the lab's project pages) shows them highlighted in dev, and in production a run of them becomes one quiet "Details coming soon." On the city's project pages they are left out, with any section that has nothing else. **Never answer one yourself.**

## 4.4 Any amount

The site must look finished with whatever the owner has. Nothing may assume a number.

| | Fits | Beyond or below |
| --- | --- | --- |
| Roles | 1 to 3 panes on the thread (9.5) | more: the newest three, all of them on `/experience`. None: the panes show education, the headline and menu say "Education"; without that either, projects |
| Projects | 1 to 7 panels | more: the first seven by `order`, all of them on `/projects`. One: no previous, next or count, and the wall shows one screen |
| Skills | up to 12 rows of signs (9.5) | more: smaller letters and rows down to 80%, then the last ones only on `/skills`. Not grouped: you group them |
| Figures | 0 to 3 | the block closes up |
| Awards, education, readers, strengths | any | an empty part is left out with its heading |
| Name | 1 to 4 words | long names shrink, never wrap inside a word except as 6.2 says |

Test it with two made-up content files kept under `tests/fixtures/`: a small one (one project, no roles, one skill group, a one-word name) and a large one (seven roles, twelve projects, 70 skills, a long name).

## 4.5 The adapter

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
- A project has its own `accent`; on the pages by day use a deeper mix of it. A role has a hue on the thread: amber, cyan, rose, then again. A skill category has a tree hue: amber, cyan, green, violet, rose, then again.
- Glows only in the dark. By day no text shadow and no glow.
- The lab, privacy and 404 pages are always dark and use `tokens.json`: near-black ground, cyan accent, magenta second accent.

## 5.4 Plate and button

`src/ui/city/sign/sign.css` (Appendix A) draws both. A plate (`.sign`): blurred smoked glass, an outer line, a second line 5 px inside, top left and bottom right corners cut by 14 px. A button (`.sign-action`): a small enamel plate, at least 44 px high, corners cut by 8 px, double line; its line lights on hover, it has a ring on `:focus-visible`, sinks 1 px when pressed, dims when disabled, and shows `progress` when busy. `--quiet` is an underlined word. `[aria-pressed=true]` is lit. `--tone` recolours either. The same component is a link where it leads somewhere and a button where it acts.

## 5.5 Motion

- Home headlines: each line fills its column (measured on a canvas, capped as a share of the window height) and opens from width 62 to 125 while it is uncovered from the left, 1.0 to 1.1 s, starting at 180 ms, each line 100 ms after the last.
- Words that act, once, as their section arrives: **stack** ("Things I've built": letters fall 1.35 em and land with weight, 48 ms apart), **wave** ("Say hello": one wave, 60 ms apart), **fast** (shoots in leaning 30°, 8 px too far, settles, 620 ms), **count** (counts up in 900 ms), **fewer** (starts as much taller as the figure takes away, then loses it, 1.5 s). A figure like "12x" is fast; a percentage whose label says fewer, less, lower or reduced is fewer; every other number is counted; a word just appears.
- Pages: headings rise letter by letter from behind their line's edge; paragraphs come in line by line; the story on About lights up word by word by itself in 2.6 s; large figures gather out of dots; project names print cell by cell; figures roll; the email address scrambles on hover.
- A real element always holds the whole text for screen readers; moving letters are `aria-hidden`.
- Each effect resets when its home section leaves and plays again on return; on pages it plays once.
- Easing `cubic-bezier(0.22, 1, 0.36, 1)` in the city; token eases elsewhere.

## 5.6 UX rules that always hold

- Text contrast 4.5:1, large text and controls 3:1, by night, dusk and day, **over the real picture**.
- Every control has hover, focus-visible, pressed, disabled and busy states where they apply.
- Touch targets at least 44 px. Form fields at least 16 px, or iOS zooms.
- Nothing shifts the layout, blocks input, or hides content from assistive technology.
- `prefers-reduced-motion`: no opening, flights become a cut through dark, roles change by a cut, no drift or sway, no acting words, `transition: none`. Everything stands in its finished state.
- Works at 360, 768, 1280 and 1920 px, in portrait and in a low window (a phone held sideways). "Narrow" everywhere means `(max-width: 760px), (max-aspect-ratio: 9/10)`.
- No sideways scrolling anywhere.

---

# Part 6. The document and first paint

`CityLayout.astro` is the document of every public city page. In order it sends:

1. Head: metadata (Part 15), icons, `theme-color`, one inline boot script, font preloads.
2. `<div id="city">` with the **mist**: a blurred image of the view in CSS, about 1 KB for each time of day and screen shape. On home also the **gates** (6.2), as SVG and CSS. This is the first paint.
3. On pages other than home, `/experience` and `/skills`: the **first screen**, the app's own React components rendered with `renderToString` at build into `<div id="first">`.
4. `<main id="plain">`: the same content as plain semantic HTML with links. It serves crawlers and readers without JavaScript, and shows by itself after 12 s if the app never starts.
5. The question about return visits (13.1), hidden until needed.
6. The content JSON, escaped so it cannot close its script tag.
7. The app's module script.

## 6.1 Time of day before the first paint

- Three moods: `dusk`, `night`, `day`. The page wears `data-theme="night|day"` and `data-mood`. Dusk wears the night theme.
- The order: the visitor's saved choice (`localStorage['site:theme']`), then the owner's saved default from `/api/theme`, then **dusk**. The HTML itself is dusk (`data-theme="night" data-mood="dusk"`), so a slow or failed answer and a page without JavaScript are dusk too.
- The inline script always sets both attributes, applies a saved choice at once and asks nothing. With no choice it sets `data-theme-wait`, which hides the body with `visibility` (not opacity: Chrome never counts text first painted at opacity 0 as shown) on night's ground, asks `/api/theme`, and shows the page when the answer comes or after 800 ms. A late answer is ignored. The default is never written into storage, where it would pass for a choice.
- The function is authored in `core/city/theme.ts`, uses nothing but its arguments, and is inlined with `toString()`. The app awaits its promise, so the city is built once, for the right mood.

## 6.2 The opening

A first visit to `/`, without a section in the address and without reduced motion, begins before the city's closed gates, and so does one 30 days after they last opened. The inline script marks it with `data-arrive`; `localStorage['site:arrived']` keeps the time. If nothing can be stored, there are no gates. A second inline function preloads the hero's still for the mood and shape: the gates open onto it.

- **The gates** are two leaves of smoked glass, through which the mist shines, with one large fan in brass lines across both: nine rays to a leaf, scalloped blades, a small stepped tower in the middle. The owner's name stands in capitals on a plate across the seam, in the headlines' lettering. They are SVG and CSS in the server's HTML, so they are the first paint; the app only moves them. Without the app they go after 12 s.
- **The lights:** nine pairs of lights along the fan come on one after the other, 110 ms apart; the last waits for the picture. The gates are `aria-hidden`; a polite status says `copy.gates.said` once. There is no progress line and no Skip button: they would be gone before they were read.
- **They open as soon as there is a picture behind them,** the still or the film, and after 1.2 s in any case. They never wait for the 3D city. All lights come on, a line of light runs down the seam (120 ms; touch 60), and the leaves slide apart in 0.9 s (touch 0.6), slow to start and slow to stop: `cubic-bezier(0.72, 0, 0.14, 1)`.
- **The name becomes the headline.** As the leaves move, each word leaves the plate for its line of the hero's headline and grows to its size there, at 86% of the leaves' way. The first word comes down last, so that no word passes through another. By day the lit letters turn to dark ink on the way. The rest of the hero's words are there as the leaves go.
- Meanwhile the picture behind comes a little nearer, in CSS.
- **Any key, wheel, touch or click opens them at once,** in 0.5 s, and is spent: it does nothing else. Tab opens them and still moves the focus. A lone modifier, or a key with Ctrl, Alt or Meta, does nothing. Opening a page ends the opening for good.
- **Move only `transform` and `opacity`, with the Web Animations API:** the app is starting meanwhile and keeps the page's own thread busy.
- The name is fitted to the plate by CSS alone, from the width of its words measured beforehand (`npm run nameplate`). A unit test fails if the name in the content has no measurement.

## 6.3 Handing over from the first screen

The app starts after the served screen has been painted (two frames and `document.fonts.ready`, at most 400 ms). It mounts with `flushSync`, removes the served screen when its own stands, and keeps the scroll position, the keyboard's place, and a button pressed too early, whose press it then performs. What was being read does not animate in again. A served form is `inert` until the app is there, or typed text would be lost.

Components that are server-rendered must load without a browser: wrap `matchMedia`, and read the content from `globalThis.siteContent`.

## 6.4 Stills

`public/stills/<section>-<mood>-<wide|tall>.webp`, 30 files, photographs of the finished scene at 1600x900 and 810x1440, under 270 KB each. They lie under the page until film or city is there, and are the picture where there is neither. Once the page is quiet (2.5 s) fetch those of all five stops: whoever jumps to a stop whose clip is missing sees its still at once. `npm run mist` makes the mist's CSS from them, which also shines through the gates. Until the scene exists, use painted gradients in the mood's colours with the same names.

---

# Part 7. The city app

## 7.1 States

`html[data-city]` is `loading`, `ready` or `flat`.

- **loading**: the page can be read and scrolled over the still at once. The page's own scrolling moves the sections. Nothing waits for the city, on any device.
- **ready**: the film, or the live city, fades in over the still and takes over scrolling from where the reader has got to.
- **flat**: `?quality=off`, data saving, reduced motion or 2G where there is a film; and where there is none, no WebGL 2, no graphics card, an error or a lost context. The five sections stand one under another over the still, as normal page scrolling, with all their content: role cards, project cards, skill lists, the open form. The engine and its files are never downloaded.

A tab in the background neither builds the city nor plays the opening until it is looked at. `Stage.tsx` plays the film (Part 18) if the build says there is one, and builds the live city if not, or with `?film=off`. It never asks the server first.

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
| **Experience** `#about` | the roles on a thread, one in front | headline, the headline figures (the one that belongs to the role in front is lit), in the film also that role's title, team and dates, "Full history" to `/experience` |
| **Projects** `#projects` | the showpiece and a glass panel for each project | headline, previous and next, the front project's name, its place ("1 of n"), in the film also its summary and metric, "Open project", "All projects" |
| **Skills** `#skills` | a neon sign for each skill on a tree | headline, All and the categories as buttons in their colours, "All skills" to `/skills` |
| **Contact** `#contact` | a room high above the city | headline, email, the owner's links, résumé, "Write a message" |

- **Projects:** plate and panels follow each other. Turning them by button or arrow key is announced politely; when they move on by themselves (after 9 s) it is not. While the plate is hovered or focused the panels hold still. Clicking the front panel opens its project.
- **Skills:** choosing a category folds the other signs away, in the scene and by button alike. Clicking a sign chooses its category. In the film the tree stays as it is, and the plate lists the category's skills in words.
- **Contact:** "Write a message" opens the form as a pane in the window at the left, placed each frame by where the scene says that window is, held still while a field has the focus. It is one form, shut or open, so nothing typed is lost. Close, Escape, or leaving with nothing typed shuts it; focus goes into the form and back to the button. Typing while the city is being built opens it.

## 7.4 Around the sections

- **Header:** the owner's name (hidden while the hero says it large), which flies to the top, the bar, and the sky switch.
- **The bar:** Projects, Experience, Résumé (the PDF, in a new tab) and Contact, from `copy.ways`, as real links with `aria-current`. In sight on every stop and in every flight, on phones as a line of its own under the header. It never fades.
- **Rail** at the left: the five stops with numbers 01 to 05 on a shallow arc, a line that fills with the scroll, `aria-current`. Beside the open form it shows numbers only. On narrow screens it is gone.
- **Sky switch:** a small window with this city's skyline in SVG; sun and moons ride a wheel behind the towers. A round lens slides over it: left night, middle dusk, right day. A click goes on to the next of them; it can be dragged; arrow keys, Home and End step. It is a `role="slider"` with value text. The city changes when the lens is halfway. The choice is saved at once.
- **Menu**, on the city and on every page over it: "Menu" on a tab at the right edge. It is the city's metro, **Line 7**. The tab runs up and down the edge, then spills open into a dark glass panel, whose outline is one SVG path made from five numbers so GSAP only moves numbers, with two gold light trails following. Inside: an amber LED board ("Line 7 ▸ Projects"), a track with a stop for each station and a three-car train that runs to the one pointed at, a neon line drawing for each station, the stations as large links (Home, About with Experience and Skills, Projects, Contact), and the outside links. `aria-current` marks the place. It is a keyboard-usable set of real links, focus stays inside while open, Escape closes the menu before the page under it.
- **Status line** at the foot: frame rate, and invented weather ("SECTOR 7 · RAIN 94%" or "SECTOR 7 · CLEAR 24°"), `aria-hidden`.
- **Hover label** at the pointer on a landmark: its name and "Click to travel".
- After 5 s without any input, the rail, switch, status and play buttons fade away until the next touch.
- A polite live region says the name of the stop the city rests at.

## 7.5 Flying and photographing

Offered on wide windows with a fine pointer only, as "Fly the city" (F) and "Photo" (P). The page's sections step aside and `inert`; Escape or a button gives back exactly the place left.

- **Loading:** under the film the live city is built on the click, on a canvas of its own, behind a small panel with a bar, a word for what is being done (`copy.flying.stages`) and a button that calls it off. Then what only free flight shows is built (the rest of the near detail, the crowds off the route, the gates, the limit, the walls to fly against), 8 ms at a time. Scrolling on, Escape or opening a page call it off too. What is finished is kept, so the second flight starts at once; the city draws nothing while the film shows.
- **Prepared in the background:** once the page rests and no clip is on its way, fetch the city's code, scans, models and lettering into the browser's cache and plan the skyline in a worker, one piece after another. Not for touch, in a narrow or hidden window, with data saving, or on 2G and 3G. Never touch the graphics card for it: building behind a film makes the film stutter.
- **Warn, do not refuse.** A computer with modest graphics, little memory or few cores is told before anything is loaded ("Flying may stutter here"). The others are timed at the stop: half of all frames within 34 ms and 95% within 51, with the resolution lowered as far as it goes. Too slow: "The city runs slowly here". Both are a `role="alertdialog"` with "Fly anyway", which holds for the visit (`sessionStorage['site:fly-anyway']`), and "Stay". Only without WebGL 2, or where the processor draws, is flying not offered.
- **Flight is like driving.** The visitor flies the lead car:

  | | Keys | Gamepad |
  | --- | --- | --- |
  | Faster; brake, then back up | W and S, or up and down | RT, LT |
  | Turn | A and D, or left and right | stick |
  | Nose up and down to 50°, and turn | the mouse, without a button | stick |
  | Boost | Shift | A or RB |
  | Sink, rise | Q, E | D-pad |
  | Next view | Space | Y |
  | Leave; photograph | Escape; P | menu button leaves |

- **The mouse is a stick** about the middle of the window: nothing within 9% of full, full at 80% of half the shorter side, gentle near the middle. It takes hold over 0.9 s and only while it is over the city. Do not lock the pointer: Escape must leave at once and the buttons must stay in reach. A small reticle shows it. In the middle the car levels out. "Mouse up points down" turns it round and is kept in `localStorage['site:flight-flip']`.
- **Four views:** "Behind the car", "In the seat", "From above", "Alongside". Changing sweeps the camera round the car; its name shows for 1.8 s. The lens behind the car is 55°, wider with speed and boost; the camera comes closer at walls. With reduced motion views change by a cut.
- **Speeds:** 26 m/s left alone, 90 flat out, 170 with boost, 34 backwards after standing 0.35 s under a held brake.
- **The same at every frame rate:** step the car by 1/120 s and move car and camera with critically damped springs. Heavy but forgiving: the body follows its nose with a little delay and banks.
- **It never enters a wall:** three balls of 1.7 m radius along the car, moved in steps under 1 m against the buildings; on touch it slides along. Feelers, 15 times a second, steer it away before, but hardly where the way ahead is open, so that it can fly through a station. The pilot's hand always outweighs the help.
- A panel shows km/h, the controls (for 18 s, and again by button), View, Photo and the way back.
- **Limits:** a rounded rectangle 4,200 by 5,600 m around (0, -1006), from just above the road, or 1.4 m above the river, to 1,500 m. From 420 m before it, a honeycomb of orange light glows ahead, three arrows point home, and the panel says "Turn left", "Turn round", "Come down (Q)" or "Good, this way is home".
- **Gates:** five rings of light, 8.5 m in radius, open in flight near each landmark. Flying through one lands at its stop.
- **Photo mode:** a free camera outside walls. Lens 14 to 200 mm, focus (click to set), blur, tilt ±30°, rain 0 to 100%, "Hold the moment", hide everything (H), save a PNG named `city-<mood>-<time>.png`. From flight it returns to flight.
- **Hidden sensors:** five brass buoys with a blue light. Clicking or flying past one turns it gold and says "Sensor 2 of 5". Kept in `localStorage['site:sensors']`. The fifth earns a show: 20 s of drones that climb over the canyon, draw the owner's initials, turn once and scatter.
- Clicking any neon sign makes it flare, stutter, spark and recover.

---

# Part 8. Scroll and flight

## 8.1 Timeline

The page's height is the timeline, in screens. Stops last 1.0, 3.3, 1.5, 1.3, 1.7; the flights between them 1.8, 2.2, 2.4, 2.6. That makes 17.8; the page is one screen longer. A section's text fades out in the first 0.9 s of a flight and in during the last 1.6 s of the next. A stop rests 40% into its range, the first one at its start.

**Experience has a stand for each role on its thread:** 0.5 screens to stand, 0.9 to turn to the next. Three roles make the 3.3 above; work the number out from the content (one role: 0.5; two: 1.9), and everything after it. With three the page rests at 0; 3.0, 4.4, 5.8; 8.9; 12.72; 16.78.

One pure function, `roleAt(T)`, says which role is in front and how far the thread has turned between two. The city, its film and the recorder all ask it.

## 8.2 Moving

- **Wheel:** three notches, or two swipes on a touchpad, the same way and less than 1.2 s apart, fly to the next stop, or at Experience turn to the next role. One alone moves the page a little inside its stop and never out of it. Count notches, not pixels; count one touchpad swipe once, by `event.timeStamp`.
- **Finger:** one swipe is one stop or one role, as soon as it has gone 40 px. Take such swipes from the browser with a non-passive `touchmove`, or its coasting ends the flight. Leave it taps, sideways swipes, pinches, a zoomed page, a pull down at the very top, dialogs, sliders, and any card with more text to show that way.
- **During a flight** further pushes of the wheel the same way do nothing, while another press of an arrow key is remembered and follows; the other way turns back along the same path. In the film (Part 18) a new push the same way lands at once, if it begins at least 1 s after the last one and 2 s of the flight have been seen: people go on turning a wheel without meaning anything by it. Another press of the key lands after 0.5 s.
- **Keys:** 1 to 5 for the stops; arrows up and down, Page Up and Down and Space for the next stop or role.
- **Roles** turn in 1.7 s, forwards and back. Back from Projects cuts to the oldest role. The menu, the rail, number keys and links go to the newest.
- The scroll bar works as on any page: the camera flies after it. A jump of more than 3.4 screens is a cut.
- **In the live city the next stop is reached by its whole flight. Backwards, or several stops away, is a cut** through dark (320 ms) to the last 3.6 s of that stop's own approach (60% of it, if it is shorter than 6 s). Nobody flies backwards. In the film the flights are shorter, and every other jump melts straight to its goal (Part 18).
- A page left between two stops or two roles goes to the nearer after 0.7 s.
- Cards that scroll keep the wheel while they have more to show. Over a dialog the wheel is the dialog's.

## 8.3 Paths

`src/core/city/scene/data/paths.json` (Appendix A) has the four flights as keys: time in seconds, position in metres, what to look at (a point, or the way it is going some seconds ahead; left out, attention keeps moving between its neighbours), vertical field of view, and `shift`, which slides the subject sideways by that share of the frame, through the lens (`filmOffset`), so towers stay upright.

- Position is a smooth spline through the keys, eased at both ends; attention is smoothed in time; roll follows the turning a little. The same time always gives the same picture. End of one flight and start of the next are the same pose.
- `pace` is how many times faster than drawn each flight is flown in the live city: 1, 1.75, 1, 2. So they take 6, 5.3, 11.4 and 11.8 s.
- The rig adds what makes it feel held: a glide that carries on 0.3 to 3 m towards the subject after landing, handheld wander (0.5, 0.35, 0.03, 0.35, 0.02 m at the five stops), and damped pointer yaw and parallax.
- Tall screens: widen the lens to 1.42 times, at least 58° and at most 75°; raise the picture by 23 to 30% of its half height (4% at Experience) so the text has the lower part; drop the shift; at Experience stand 17 m nearer and at Skills 60 m further back, eased in over the end of the flight there.
- The lead car waits beside the first view, flies ahead of the camera on every flight, and turns away before each arrival.
- Report each frame to the page: place on the timeline, stop, role in front, text visibility, pointer lean (plates sway up to 6 px against it), and in page pixels where the front project panel and the contact window are.

---

# Part 9. The city in 3D

One unit is one metre, y is up, the canyon runs along z and the camera travels towards -z. The numbers here are what the flight paths were drawn around: **keep landmark places, sizes and clearances exactly**; how things look inside them is yours to do well.

## 9.1 Look

Art Deco grown to impossible size, in **glass and metal**: setbacks, fins, sunbursts and domes in smoked, black and bronze glass between ribs of steel, titanium, bronze and copper, with brass trim. No stone and no brick on its buildings. Each wall mirrors the sky and the lit towers opposite. Warm light climbs from amber streets into cool blue air. A river runs through it, trains run over it, and far behind it stand mountains and works of giants. The one cold, glowing thing is the Herald, a teal hologram that stands over the end of the canyon and can be seen from every stop. Rounded finned vehicles fly in lanes. It is lived in: steam, flags, washing, people.

Original designs only. No real brands, logos or car marques, and nothing copied from a film, game or series. Signs use invented names: VESPER, HALO BAR, COMET CLUB, MOONMILK, ZEPHYR, KAIROS, ARCADE, MERIDIA, RIOT RADIO, VELVET, LANTERN, ROOMS, DRIFT, TONIC, STARLINE, ORBIT AIR; in The Works PARTS, NOODLES, NIGHT SHIFT, SCRAP, REPAIRS, HOT BATHS, DYNAMO.

## 9.2 Plan

- **Canyon:** the straight avenue at x = 0. Building fronts at |x| = 90 for the first column of plots. The grid is 106 by 106 m, 17 columns to each side, rows from z = 1454 (row 13) to -3528 (row -34). Beyond |x| = 150 the grid bends into curving boulevards (up to 78 m in x and 96 m in z).
- **Four quarters**, mixing over several blocks so no border shows: the **canyon** in the middle; **The Works** east of x = 205 (industrial, always damp, cold light); **the Terraces** west of x = -205 (warm, stepped gardens); **Garden Heights** north of z = -640 (bright and gold, planted). A third to a half of the plots hold guests from another quarter.
- Each plot has at most one tower and two or three low buildings (up to 122 m) that crowd the street. Tower heights follow slow waves, so the skyline has hills and valleys; none passes 550 m. Of ten random candidates take the design whose nearest twin is farthest away.
- **Clearance is a rule, not a hope.** Sample the four paths every 5 m. No generated building may come within 13 m beside or 15 m below the camera, nor rise into the wedge between each stop's eye and the lower edge of its subject. Cap heights by this function; below half its design height a tower is left out. A unit test walks every path against every building and landmark.
- **River and metro have their ground first.** One module without three.js holds their courses; the plan, the worker and every builder ask it, and nothing generated may stand there.
- **River:** a ring of water round the Herald's tower, 84 to 122 m from (0, -1500), and one straight canal, 34 m wide, from it westward along z = -1500 to the edge of the streets at x = -13500. Water at y = -2.6, paved quays 9 m wide at 0.22, a road of 15 m round the ring. Cut the sheet of streets open for it. Steel bridges on one broad arch with bronze edges, crown 5.7 m: eight over the canal within 2.6 km of the ring, four over the ring on the diagonals. Lamps every 22 m, railings, trees, moored barges, and a row of houses along both banks as far as x = -1900.
- **Beyond the detailed city,** silhouettes and rings of suburb lights run out into haze; the sheet of streets runs 13.5 km each way.
- **The backdrop** stands behind that: three ranges of mountains round the city, 26, 18.5 and 12.6 km away, and among them five works, by bearing from (0, -1006), north being -z: a sunrise of three nested arches 6 km wide (-31°, 20.5 km), a mast into the clouds (35°, 14.8 km), a stepped mountain city 2.5 km high (75°, 13.6 km), a viaduct (173°, 15.2 km), and a great dam with a fall in its middle at (-13400, -1500), in line with the canal. One mesh, one material, under 12,000 triangles, with 16-bit indices. Draw it straight after the sky without reading or writing depth, in the sky's own colour behind each face, darkened by how near it is. With no depth the order decides: add the farthest first. Nothing is ever seen to end.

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

Each design comes in one to three **skins**: what its walls, piers, trim, spandrels and windows are made of (9.8). Towers that frame the first view are placed by hand near (-95, 930) dome, (-91, 811) sunburst, (-91, 706) spire, (96, 819) twist, (96, 706) lattice, (-91, 599) shell, (-91, 387) pagoda, (96, 387) waisted, (200, 930) bud. The **Ivory Tower**, satin aluminium tapering to a gold needle with a garden terrace, 484 m, stands at (-165, 860).

Along the camera's route, within 320 m, buildings have real piers, reveals, cornices, roof plant, awnings and lit shopfronts. Farther off the same walls are painted in the shader, and window grids melt to their average before they are smaller than a pixel. No shimmer.

**Windows:** rooms behind glass with depth, lamps and blinds. At night about a third are lit, in believable stretches of a floor, 2700 to 4000 K. By day almost none.

**Weathering** has causes: streaks under ledges, soot in corners, splash at the base, rust under fixings, worn edges.

## 9.4 Moods

`moods.json` (Appendix A) has every value that changes: sun, sky, clouds, haze, street mist, lamps, share of lit windows, exposure, wetness, stars, rain, Herald. Colours are linear. A change of mood blends all of them over 2.5 s, except the sun's direction: its light sinks to nothing, it changes place unseen, and it rises again, or its shadows would sweep the whole city. Its shadow map is captured again then. **Night** has moonlight, rain over The Works and on the last room's window, searchlights and stars. **Dusk** has a low sun that rakes the upper floors and leaves the canyon to the street lamps. **Day** is clear with large clouds, lamps off, signs barely lit.

## 9.5 Landmarks

1. **The Herald** (hero): an original armoured, winged figure, one arm raised with a small ringed planet, 350 m tall, standing on a drum tower of 128 m width at (0, 640, -1500), facing the canyon, with the river round it and the grand station in its foot (9.6). `npm run herald` sculpts it as a signed distance field (torso, head with helmet, layered feathers, pleated armour, staff arm), meshes it, and writes `public/scene/herald.bin`: quantised positions and normals, under 1 MB. It is drawn as light: once into depth only so near surfaces hide far ones, once as a rim-lit teal skin that never burns to white, once faintly as insides; fine scan lines and a rare dip. It holds back the sky behind it, or clouds turn it milky, and throws teal light into the haze and on nearby walls. By day it is a ghost. Around its feet, at y = 636 on a ring of 204 m radius, the **owner's name** in bent glass tubes 54 m high turns so it is always read from the visitor's side, lit letter by letter.
2. **Ledger Tower** (experience): a round tower of black glass ribbed in bronze at (97, 600), 90 m across, 420 m high, turned towards (-17, 732). **The roles hang round it on a screw thread,** each a pane of see-through glass 40 m wide round the curve and 40 m high at radius 53 m, framed in neon in its role's hue (amber, cyan, rose). The newest hangs highest; each older one is 58° further round and 18 m lower. As the page scrolls the thread turns and climbs along itself, so one pane always stands in front with its middle at y = 250, the next waits lower on the right, and the one before rolls away up to the left. Side panes are dimmed to 40%.
   - **A pane** has, in this order, dates, title, team, the summary sentence by sentence, and along its foot a small moving line picture that fits the role's work and claims nothing.
   - **The rail** of the thread passes in front at y = 222: a tick for each month, the numbers of the years, and each role's stretch in its hue. A fixed ring of 3.5 m radius behind it marks the time in view. Periods that cannot be read or put in order: a plain rail.
   - **The heading,** EXPERIENCE in glass tube 6 m high at y = 276, stands still behind the panes.
   - Draw each pane once; turn, dimming and the picture are worked out in the shader.
3. **The deck** (projects): an open workshop hung over Foundry Avenue at (260, 96, 120), 26 m square, under steel trusses on a hall clad in titanium, with a tool wall, benches, tyre rack, crane, trolley jack and crates. On a bronze-rimmed turntable, one turn in 90 s, stands the **showpiece** (`city.showpiece`): something from the owner's work, built in code from their description with real materials and at least the detail of the vehicles in 9.6, within 3 m by 1.6 m and 1.2 m high, so that the panels behind stay clear. The tools round it suit it. Without one: an original streamlined concept car. Behind it on an arc of 6.4 m stand **one curved glass panel for each project**, 2.7 by 3.4 m: name, tagline, tags, two results, and below them a live line drawing by the card's `visual`: **layers** (sheets lifting apart), **scan** (a fan sweeping over a scene), **trace** (curves drawn over each other), **pipeline** (cards moving through columns), **site** (a web page assembling itself), **network** (nodes passing messages), **chart** (bars and a line settling), **document** (text read and marked), **signal** (two waves on a scope, for anything else). Draw all nine. The same drawings serve the wall, the project page and the plate without 3D. The front panel stands straight behind the car as the visitor sees it. The arc turns by whole panels, by button, arrow key, drag or by itself.
4. **The Circuit Tree** (skills): a glass tower at (150, -760), 425 m high, whose lattice of satin aluminium is a circuit board grown into a tree (scenery, whatever the owner's field): gold tracks with 45° corners and beads of light climbing them, black chips as balconies, gardens, lanterns, a canopy. On its branches hangs **one neon sign for each skill, everyday tools too**, dark enamel in a bronze frame with letters in its category's hue. Signs hang four to a row, 47 and 91 m either side of the trunk, rows 11.3 m apart from y = 374 down, each category starting a new row. On the phone tier two to a row at 40 m, rows 9.4 m apart.
5. **The black tower and its room** (contact): glossy black glass wound round itself with threads of light up its edges, at (-323.5, -231), 583.5 m to its tip. One storey is a real room, origin (-310, 468, -245.5), 6.7 m high: glass from floor to ceiling on two sides in thin black frames, with bars towards the Herald at x = -5.45, -2.9, -0.35 and 2.15 at local z = -4.46, so the whole Herald stands in one pane and the form can hang in the pane from -2.9 to -0.35. Walnut kidney desk with three monitors (invented working screens that suit the owner's field, each labelled SIMULATION), keyboard, banker's lamp, one or two tools of their trade, a chair turned away as if someone just stood up, a rug, books, a bed with creased linen, plants, a poster for an airline that never was. The camera comes in through a glass leaf that draws aside, with one ripple through the picture. Rain beads and runs on the window at night, each drop showing the city upside down.
6. **The Boiler Cathedral** at (612, 130): a vaulted power hall of dark bronze, brushed steel and copper that closes the view down Foundry Avenue, furnace light behind its great window, four steaming stacks.

Hovering a landmark brightens it and shows its label; a click flies there. Buildings in between block both.

## 9.6 Life

- **Traffic:** about 700 flying vehicles near the route in lanes at several heights, following each other, and thousands more as lamps on lanes in the distance, moved on the graphics card. Eleven original designs, all without wheels: Comet (ray-gun rocket), Razor (low folded wedge), Duster (open skiff with a caged fan), a chequered cab, Saucer (family disc), Monarch (finned cruiser), Mule (freight tug), a two-deck bus, Warden (patrol wedge), Hornet (one rider), and **Meteor**, the lead car: deep red and cream, long hood, bubble canopy, turbine on the back deck, twin round red tail lamps.
- **People:** about a thousand jointed walkers with their own height, build, coat, hat, bag, umbrella and gait, placed and moved on the graphics card along closed ways on pavements, bridges and platforms, so nobody meets, vanishes or walks through a wall.
- **Metro** STARLINE: trains on twin beams at 22 m, 7 m to each side of the line's middle. The whole network is **one closed way of some 12.7 km that never crosses itself**, so nothing can collide: trains keep to the right, and a branch only turns off and joins again on its own side. It turns round south of z = 1250, runs up the canyon through the Herald's tower, and has three branches, each with a loop round a block at its end: the Works, leaving at z = -402 to the east; the Terraces, leaving at z = -827 to the west; Garden Heights, beyond the tower, turning east at z = -1992. Bends at the junctions have a radius of 92 m.
  - **Stations:** island platforms at z = 985, 405, -175, -620 and -1060 on the avenue, two in the Works, three in the Terraces, three in Garden Heights. With the hall, 28 places to stop.
  - **Trains:** 28 of four cars on one timetable, 9 s standing and 30 s to the next stop, so each leaves as the one ahead has made room.
  - **Grand station:** a domed hall of 50 m radius in the foot of the Herald's tower. The beams part round a round platform. An arched portal to the north and one to the south, 27 m wide and 65.5 m to the crown, stand open: the visitor can fly through. Draw it within 1,000 m.
  - Take buildings away from the beams after the plan is made (towers within 4 m, low ones within 6 m), so that all others keep their places. Where the line crosses the ring it rides on steel arches.
- **Five sky bridges** across the canyon at (z, height): (-14, 64), (392, 212), (-298, 104), (-512, 42), (-725, 150).
- Three airships (ORBIT AIR, MERIDIA, KAIROS) on slow rounds at 720 to 800 m, gulls that beat and glide, searchlights at dusk and night, glass lifts climbing towers, about 50 neon signs with real tubes, eight invented posters, flags, banners, washing lines, steam from vents, wisps of cloud caught on the tallest crowns.
- Sensors at (38, 305, 990), (270.6, 97.1, 113.6), (-299.4, 464.6, -254.6), (0, 88, -298), (74, 968, -1468). Gates at (-44, 384, 1105), (22, 303, 668), (214, 106, 134), (92, 366, -700), (-262, 498, -236).

## 9.7 Picture

In this order: scene in linear HDR with motion vectors, into which height haze and street mist are already mixed; bounced light and contact shadow (half resolution), applied to the surface and not to the air in front of it; volumetric clouds and shafts of light; temporal upscaling; the sharp layer; camera motion blur; bloom (threshold 1.1, strength 0.32); exposure; vignette; ACES tone curve; a slight grade; fine grain.

- **The sharp layer:** the words on the thread of roles, project panels and skill signs are drawn again after upscaling at every pixel of the screen, hidden where the city stands in front of them, with the same haze over them. Without it the words are mush. Far away the ordinary picture carries them.
- **Sun:** cascaded shadows near the camera plus one captured depth map of the whole static city.
- **Street light:** a coarse 3D grid of light gathered from lamps, shops and signs, sampled by walls, cars and people, so each sign colours what is near it.
- Haze is computed exactly along the ray for exponential height fog, tinted towards the sun.
- Reversed depth buffer. Near plane 0.3 m.

## 9.8 Surfaces

One table gives each of about 55 surfaces its two linear colours, scan, metres per tile, roughness, metalness, bump, panel size, streaks, how clean it is, how far its panels hang out of true (neighbours then mirror different bits of sky), how far its brushing smears what it mirrors, and whether it is a coated glass, whose windows wear the same coating.

- **Glass:** smoked, teal, bronze, clear, black, matt black. Panes of about 1.5 by 2 m, roughness 0.05 to 0.09 (matt black 0.42).
- **Metal:** brushed and polished steel, gunmetal; satin, bright, champagne and rose aluminium; dark bronze; matt, polished and heat-coloured titanium (violet, with straw); bronze, copper, brass, gold, verdigris; dark, black, green and galvanised steel. Keep metalness a little under 1, or sunlit walls lose their own colour.
- **For streets, decks and rooms:** asphalt, kerbs, pavers, enamel, timber, cloth, roof felt and the like.

| Quarter | Skins |
| --- | --- |
| Canyon | black glass and steel; matt black glass and gunmetal with verdigris; bronze glass with copper, or with champagne and brass; black glass and brass; satin aluminium; rose aluminium; dark bronze; matt titanium |
| The Works | gunmetal and brushed steel with heat-coloured titanium; matt black glass and black steel; corrugated sheet |
| Terraces | champagne or rose aluminium with bronze and teal glass; tinted glass |
| Garden Heights | satin aluminium and clear glass with gold |

**What walls mirror:** the sky from the environment, and in front of it two rows of made-up towers with lit floors, worked out in the shader from the mirrored ray (one some 46 m away, one 150 m). Without them a glass city looks like foil. Only for walls smoother than 0.34, fading out where a mirrored tower is a few pixels. No extra pass, no probe. Not on the phone tier.

**Water** is one material without a second render: small repeating waves, the sky's own painting, made-up house fronts at the banks, the Herald's tower, the lamps as long streaks at their real places, and the Herald's teal. Its mesh must stay out of recorded bundles. On the phone tier it mirrors only the sky.

`npm run surfaces` writes twelve tileable scans as strips of 256, 512 and 1024 px squares to `public/scene/`: plaster, concrete, brushed metal, brick, asphalt, rust, bitumen, painted plaster, sandstone, small tiles, weathered planks, corrugated sheet; most serve streets, decks and rooms. Red is tone, green roughness, blue height; make them from seeded layered noise, Voronoi cracks and masonry patterns, as lossless WebP, about 1 MB for the 512 set. Load a strip into a texture array with mipmaps. Vary each surface at two scales so no tile shows.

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
| Skins to a design | all | all | all | one |

On the phone tier also: one paint shader for every vehicle, half the cars, all silhouettes in one band, no motion vectors for things that stand still, clear sheets drawn once, walls and water that mirror only the sky, no furniture or boats on the river, shut lit doors in place of the grand station, and nothing built that only free flight shows.

**Choosing:** no WebGL 2, or WebGL drawn in software: `off`. Touch only: `phone`. Data saver, a weak integrated card, 2 cores or 2 GB: `low`. 4 cores, 4 GB, reduced motion, or an entry-level card (such as RTX x050, GTX, Iris, Radeon integrated): `medium`. Else `high`. `?quality=high|medium|low|phone|off` overrides and is remembered in `localStorage['site:quality']`; `?quality=auto` forgets it. The tier is that of the live city; which size of the film a device gets is decided in Part 18.

**Governor:** judge the median of 45 frames. Over 19.5 ms, lower the resolution a step (1, 0.9, 0.8, 0.71, 0.62), and only at the bottom step down a tier, never to `off`. Under 17.4 ms for 9 s, go one step up; a step up that fails is not tried again for a minute. Ignore frames over 250 ms. A chosen tier is held.

## 9.10 Loading

- The engine is its own chunk, imported after the page can be read. Progress goes to the panel of 7.5, with a key for the stage: `start`, `plans`, `steel`, `towers`, `sky`, `lamps`, then `trial` and `rest`.
- A Web Worker plans the skyline and shapes the designs while files and fonts load. It imports no three.js and hands over plain arrays. If it is missing, fails or is late, the page does the same work through the same functions, with the same result.
- Build in slices that give the page a turn every 24 ms.
- The opening view first, with its shaders built and tried in hidden frames; then the rest of the route; then the other moods. What only free flight shows waits until somebody asks to fly (7.5). The visit's own mood is lit first.
- `ready` only once the graphics card has finished the first picture (a fence on WebGL, `onSubmittedWorkDone` with a limit on WebGPU).
- Mark the stages for Part 13: engine, files, build, sky, shaders, draw.
- Draw nothing while a page fully covers the city, the tab is hidden, or nothing moves.

Budgets: files for the scene at most 4 MB on `high` and 1.5 MB on `phone`; under 500 draws in the main pass on `high`; 60 frames a second at 1440p on an RTX 3060 class card, 30 on a mid-range phone; the city on screen within 6 s on such a computer with an empty cache, and within 15 s on such a phone.

## 9.11 The engine's interface

```ts
createEngine(canvas, { tier, auto, mood, content, base, spacer, found }, callbacks, signal): Promise<EngineHandle>
// callbacks: progress(share, stage) ready() frame({ T, opacities, active, role, shift, spot }) hover(h | null)
//   error(e) openProject(slug) sectionChange(id, i) play(info) found(n, which, all) timed(t) paced(fps)
// handle: scrollToSection(id) step(1 | -1) jumpTo(T) setMood(m, instant?) setCovered(on) setBack(metres)
//   projects { step(by) show(slug) front() listen(fn) }   skills { show(i | null) chosen listen(fn) }
//   fly() photo() leave()   pilot { view() flip(on) }   lens { set(partial) save() }   stats() dispose()
```

It knows nothing of React. A lost context or any failure calls `error`, and the page goes to `flat`.

---

# Part 10. The pages over the city

Each is a scrolling `role="dialog"` over the live city. Behind the first screen the city moves under a light veil; further down the veil deepens and the city stops drawing. The bar has "Back to the city" and the sky switch; the menu stays. Escape closes. Focus goes to the back button unless the reader is already in a field. Every page but Contact ends with a strip: an invitation, email, the owner's links, résumé, Privacy, copyright. Contact has only the last two.

## 10.1 About, `/about`

1. **First screen:** the introduction as h1, the story below it lighting up word by word, links; beside them the activity chart on a plate.
2. **Map:** a 3D map that stays pinned while three turns of scrolling go from the region of the world, to the country, to the city. The words change at once and the camera flies all the way each time. Regions are extruded blocks drawn in fine grain in teal; the owner's country rises above its neighbours, and their city, or two, stands on it as a gold block with a pin and its note. A picker below steps through the places; a scale bar shows kilometres. At the last stage, where there are no finer outlines, the city is a gold disc on a faint ten-kilometre grid. Coordinates are city level, looked up by you, never an address. `npm run map` makes `src/core/city/about/map/map.json` from the `world-atlas` package (Natural Earth, public domain; countries at 1:50m) for the country and what lies round it; GeoJSON the owner gave (states, districts, wards) refines the last two stages, with the credit its licence asks for shown small below. Borders are the data's: if the owner's country draws them otherwise, say in the report that own data can replace them. Without WebGL the three texts stand one under another.
3. **Experience:** the headline figures; then the roles beside a tower drawn in SVG with a floor for each role and a small scene in each room that suits the role. The lift goes to the role being read, whose floor lights in its hue. Each role has all its sentences and skills; on phones the work folds behind "What I did", open when the link names that role. Then awards and education.
4. **What I'm good at:** the strengths beside the **helix**: skills as beads on a double strand of about 20,000 grains, dragged to spin, with a picker by category that spreads that category out and lights its beads in its hue. WebGL, with a 2D canvas fallback. Names are real list items.
5. **Good to know:** a short text for each kind of reader. Then the invitation to write.

`/experience` shows only part 3 and `/skills` only part 4, each under its own h1; `/experience#<anchor>` opens at that role. Heavy parts mount when they are a screen away and fail quietly.

## 10.2 The activity chart

A year in grains: a cluster for each day, denser and brighter the busier, in two half years when narrow. A picker chooses the month, another the category; pointing at a day or using arrow keys names it. It shows public GitHub contributions, and merges hours the owner recorded in the lab (13.4): kinds appear once they have a value, "All hours" when there are two or more. The heading follows ("Where my time goes", or "My GitHub, day by day").

`npm run github` reads the public contribution calendar of the GitHub user in `socials` from `https://github.com/users/<name>/contributions`, checks that days and sum agree, and writes the last twelve months to `src/content/activity.json`. Run it once in the build. Without a GitHub link the chart shows recorded hours only, and while there are none the plate is left out. If the reading fails, write `{ "from": null, "to": null, "days": [] }`, let the plate say "Activity is not available right now", and list it in the report. Never make up days.

## 10.3 Projects, `/projects`

The projects as screens round the inside of a curved room, drawn column by column on one 2D canvas, the middle one live with its project's drawing. Move by wheel, drag, arrow keys or buttons; with five or more it goes round for all but the wheel, which gives the page back at the ends. Filters by field (All, then `city.filters`, with counts) and a Wall or Grid switch, both kept for the visit. The canvas is hidden from assistive technology; beside it is a real link to each project. Below: "Want to know who built them?" and a button to About.

## 10.4 A project, `/projects/<slug>`

Its live screen and story on the left, facts pinned on the right: position ("1 of n"), title, tagline, role, field, built with, link out. Results stand on plates lined in the project's colour. Then the sections that have content, and the next project as a large link. From the wall the chosen screen grows into this one; from the city the page opens out of the front panel and closes back into it. Previous and Next keep the keyboard's place.

## 10.5 Contact, `/contact`

Words, email, links and place; the form on a plate; between them a small **radio mast** in 3D with four sections, one for each field. A section stands twisted and dark until its field is right, then turns true and lights gold; typing sends a pulse up it; a refused field flashes red; a sent message goes out as beams and rings. Without WebGL the layout is the same without it.

## 10.6 The small pages

`/privacy` prints `pages.privacy` and holds the switch for return visits. The 404 page prints `pages.notFound`. Both use the classic shell: header with the owner's monogram, nav from `nav`, footer; short boot loader (stroke-drawn monogram, at least 1.2 s, at most 6 s from navigation start, skippable, once per session, gone at once if its script is late); page transitions with a scanline wipe; optional custom cursor on fine pointers; skip link; toasts.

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

- **Privacy comes first.** Never stored: IP address, user agent, names, emails, form contents, full referrers, query strings, error messages. With Do Not Track or Global Privacy Control nothing is sent and nothing is asked. Never inside `/lab`, nor from the owner's browser: opening the lab sets `localStorage['site-owner']`, and a switch there undoes it.
- **Return visits** only after Accept on a small sign, "Count my return visits? Accept, Decline, Privacy", both answers looking alike. Accept keeps a random ID (`site-visitor`); the server stores only its SHA-256. Decline deletes it. The choice is in `site-analytics-consent`. Hashes are forgotten a year after last seen. `/privacy` must stay true to the code.
- The browser batches events and posts them with `sendBeacon` as plain text: `view` (path, window size, screen width, referrer, first of the visit, UTM tags), `leave` (visible time, INP, CLS, scroll share), `click` (place as shares), `speed` (TTFB, LCP), `act` (resume, email, linkedin, github, demo, repo, out, by the link's host; the kind only, never the address; an element may name its own with `data-track`), `error` (`notfound` or `js`, once each per view), `city` (loading stages and frame rate, or that the visitor left first).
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

The owner's numbers over time: GitHub (REST plus the public calendar; optional `GITHUB_TOKEN`), LeetCode (unofficial GraphQL), Stack Overflow, Codeforces, dev.to, or by hand with up to 8 named numbers. One snapshot for each UTC day. Cards show the latest, the change over 7 days and a 90-day line. A reader that fails says why in a few words, and never stops the others. The first visit adds the profiles in `lab.profiles`, once ever.

## 13.4 Hours, `/lab/hours`

Hours for each kind and day in quarter hours, at most 24 a day, from 2020 to today in `profile.timeZone`. An empty box is "not recorded". Up to 12 kinds; those in `lab.hourKinds` are added once ever. The ids `github`, `all` and `date` are reserved. `GET /api/activity` serves the last 366 days, cached at the edge for 10 minutes, for the public chart.

## 13.5 The default time of day

`/lab/ui` saves day, dusk or night for visitors who have not chosen (owner's session only, `POST /lab/theme`). `GET /api/theme` answers `{ theme: 'day' | 'dusk' | 'night' | null }`, cached at the edge for 60 s.

---

# Part 14. Feature flags and the AI terminal

- Flags: defaults in `content.yaml`, overridden at build by `PUBLIC_FLAG_<UPPER_SNAKE>`, overridden for the owner alone by a `lab_flags` cookie that counts only with a valid session. The lab panel shows each flag's value and source and can preview it.
- `aiChat` turns on "Ask my portfolio" on the classic shell: a floating terminal (button or `/`), streaming, with Stop and Clear, a `role="log"`, full-screen on phones, links built as DOM nodes and never as HTML. Its client is an interface with a mock behind it that streams a canned reply and names matching pages from the content. Off by default: then no markup and no script is sent.
- `sceneThemeSwitcher`, `soundFx`, `labTeaser`, `webgpu` and `gyro` are reserved: listed, shown in the panel as reserved, read by nothing.
- Write `docs/FUTURE_AI.md`, one page: how a real answer service would replace the mock.

---

# Part 15. Search and sharing

- One source for each page's metadata, from `pages.search`: title `<Page> · <name>` (home: name, short role, city), description, canonical without trailing slash, Open Graph and Twitter tags.
- **Preview images** at build, 1200x630 PNG for each page and project, with satori and sharp: dark glass, gold double line, eyebrow, title, up to four tags, domain.
- **Structured data:** `Person` and `WebSite` on home, `ProfilePage` about that person on About, `CreativeWork` on each public project. Only what the content says: `award: true` entries as awards; a school as `alumniOf` once the degree is finished, before that as `affiliation`; no image, as there is none.
- Icons from the monogram, in the city's sign colours, flat on dark glass, with edges on whole pixels at 16 and 32 px: SVG, ICO (16, 32, 48), Apple touch, manifest icons with a maskable one. Link the ICO with `sizes="32x32"` (with all its sizes named, Edge fetches it beside the SVG), the SVG, the 192 px PNG (Google shows no SVG and wants more than 48 px) and the Apple one, from one component in both layouts.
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

`.env.example` (Appendix A) lists them; `.env.local` holds real ones and is ignored by git. All are optional to the build. A unit test fails if a tracked text file holds something like a phone number (`+` and 8 to 15 digits), a private key or a filled `.env` file.

---

# Part 17. Tests and budgets

## 17.1 Unit

Every rule in `core`: schemas and content integrity, adapter, routes, theme order, quality choice, governor, scroll timeline with its roles, clearance of the paths, the gates (lights, ways of the words that never cross), the film's clips (every place on the scroll has one, there and back), its sizes for device, window and line, the warning before flying, the time rail, flying (the same at 30 and 144 frames a second, braking before reversing, a straight flight through a portal), the floor over water and street, the metro (never crosses itself, trains apart, no building at a beam), the backdrop (the same every time, under its budget), every skin's surfaces, spots, contact, tokens and gate, password hash, Google claims, flags, events, summaries, rollup, periods, histograms, profiles, hours, behaviours with cleanup, metadata, header script, and the worker's result equal to the page's.

## 17.2 Browser

Against the production build on port 4322, with `CONTACT_PROVIDER=console` and test-only lab secrets. Projects: Chromium, Firefox, WebKit, iPhone 14, Pixel 7. Most tests run with the city off, so workers do not starve each other in software rendering.

Cover at least: each route answers with one h1 and its own content; no sideways overflow at the four widths; no console error and no policy violation; pages open and close without a reload, and back works; no JavaScript; first screen handed over with focus, scroll and early press kept; mood order with a saved, slow and failing answer; menu by keyboard; form errors, success, failure and honeypot; wall by button, key, drag and wheel; map, chart and helix; gate, login, invites and flags; privacy signals; sitemap, metadata, structured data and icons; axe on every page in two moods and with menu, form errors and terminal open.

With the city on: it builds; a link to a stop starts there; three notches fly and two do not; one swipe is one stop; the arrow keys stop at each role; the gates are gone after a key and within 3 s without one, and never there with reduced motion; the bar leads to its four goals from every stop; the plates stay clear of the front panel and the Herald; the contact pane opens in the window and keeps what was typed; flight and photo mode give the page back; a lost context leaves a readable page; without a graphics card nothing of the engine is downloaded.

**Contrast over the picture:** record each text run's box, colour and need; hide the text; screenshot; compare with the pixels behind; keep the 5th percentile. Every page, night and day, 1440 and 390 px, on the still version.

## 17.3 Budgets, as Lighthouse CI assertions

Median of three runs on `/`, `/projects`, the first project and `/contact`, phone and desktop: performance at least 0.85, accessibility and best practices 0.95, SEO 1.0, LCP at most 2.5 s, CLS at most 0.05, no console errors; total blocking time over 300 ms warns. First script at most 150 KB compressed before the 3D.

## 17.4 CI

`.github/workflows/ci.yml` (Appendix A): verify, then browser tests (Chromium on pull requests, all five on `main`), and Lighthouse on Vercel's preview.

---

# Part 18. The film

Everybody sees a recording of the city first: it is there within a second and plays smoothly on any device. The live city is for flying, for `?film=off`, and for builds without films. Write it after the scene, because it is made from it. The site must be complete without it.

- **In clips, never one long film:** seeking in a long one stands still. One table, `core/city/film/clips.ts`, names the clips, their seconds and their sizes; page, recorder and build all go by it.
  - a **loop** of 12 s for each place where the page rests (with three roles seven: `stand-0` to `stand-6`);
  - a **way** from each to the next (`way-k`), and **back** only between two roles (`back-k`), 1.7 s each between roles.
  - A flight's clip shows the whole way without a cut, as fast as the live city flies it (8.1): 6, 5.3, 11.4 and 11.8 s. Nobody has to sit through it: the words of the next stop are there after a second, and another push lands at once (8.2).
  - Every other jump melts straight to the goal's loop.
  - **A way whose clip is not fetched yet is flown all the same:** play its lightest size from the line and give it the line to itself. The scroll waits with it, the loop goes on moving, and the next words come after a second as always. Only after 4 s of waiting land without it, and from then on fly only what is fetched. Test this at 5 and 10 Mbps: on a fast line nobody notices that flights are missing.
- **Sizes:** 720p (3 Mbps) and 1080p (5.5) in H.264; 1080p (3.5), 1440p (6.5) and, wide only, 4K (12) in HEVC; 60 frames a second. `tall`, 9 by 16, for windows narrower than 0.8 of their height; `wide`, 16 by 9, for the rest.
- **The right size for the device:** ask `mediaCapabilities.decodingInfo` what plays smoothly, and wait 350 ms at most. Begin with the lightest, and let the smallest that is as sharp as the window can show take over once it is fetched, as far as the line carries it with 30% to spare. Measure the line by the clips themselves. Over 12% of pictures dropped twice in a row, or 0.7 s without data: a smaller size.
- **Still pictures** for data saving, reduced motion, 2G, and devices that cannot play the lightest size. A chosen `?quality=` gets the live city instead where motion is reduced.
- **Playing:** `core/city/film/` has the engine's interface (with `film: true`) and its scroll logic, and muted, inline `<video>` elements, three at most. A loop starts at its beginning and is never sought in. A way keeps to the scroll by playing at 0.6 to 1.5 times its speed, and seeks when over 0.7 s off. The next loop starts before the way ends, so that both move while they melt (0.2 s; jumps 0.3 s). Fetch the next clips whole, one after another, and play them from memory; keep 120 MB at most. Where a phone forbids playing by itself, show the still until a touch.
- **The words do not wait for the flight:** out in its first 0.4 s, those of the next stop in from 0.6 to 1.1 s.
- **Nothing in the picture can be clicked,** so the plates do it and say in words what the picture shows (7.3).
- **If no film loads,** use the live city. While the live city is built for flying (7.5), do not judge the film by what it drops.
- **The build says what is there, the page never asks:** `PUBLIC_CITY_FILM=1` for films as a whole, and a constant in which `astro.config.mjs` lists the sizes it finds in `public/city-video/`. Leave out a size that lacks a clip.
- **Making it:** `npm run film:clips -- [moods] [cuts] [clips]` draws each clip once in 4K, frame by frame, in a browser with a graphics card: the `high` city for wide, the `phone` city for tall. It shrinks the pictures on the card and encodes all sizes in the same pass with WebCodecs. Let the scene settle for 75 frames, unseen, before each piece. A loop's last 0.6 s melt into its first, and the camera sways once round in it (0.22° and 0.09°), so that it has no beginning. One key frame in a loop, because a key frame can be seen; four a second in a way. You may add `mediabunny` as a dev dependency to write the MP4 files.
- **Every change to the scene, its timetable or the words in it needs new films,** in a new folder (`take-2`, and so on), because browsers keep the old files for good. Say so in `DEPLOY.md`.
- **Serving it:** the files are too large for git, so `public/city-video/` is ignored. `npm run film:pack -- <folder> <release>` packs one archive for each mood and size (27, about 2 GB) and writes `scripts/city-films.json`: the release, the folder and the SHA-256 sums. `scripts/city-films.ts` runs before the build on Vercel: it reads that file, downloads the archives, checks them and unpacks only names it knows. A size that fails is left out. It exits non-zero if the file is missing, or if a mood or a shape has no size at all; then the build goes on with the live city. Do not write `city-films.json` by hand: publishing the films is the owner's step. Describe it in `DEPLOY.md`.
- **Traffic is the owner's to know:** all clips of one mood weigh about 50 MB at 1080p and 190 MB at 4K, and Vercel's free plan includes 100 GB a month. Put the real figures into `DEPLOY.md` and the final report.

If this machine cannot record, write the code, test its rules in unit tests, and say in the report that no film was made, so that the site runs on the live city for now.

---

# Part 19. Order of work

Finish each milestone, with its proof, before the next. Keep the site running throughout.

| # | Milestone | Proof |
| --- | --- | --- |
| 0 | The owner's data (0.1), then `content.yaml` | every required item of 0.2 found or answered; no `REPLACE` left |
| 1 | Tools: install, configs, aliases, lint guard, tokens, empty routes, `verify`, CI file | `verify` passes; a planted `react` import in `core` fails lint |
| 2 | Content: schemas, plugin, loader, adapter, integrity tests | a broken field is reported with its line; the small and large fixtures of 4.4 pass |
| 3 | Classic shell, components, behaviours, 404, privacy | axe clean; works without JS |
| 4 | City page without 3D: layout, mist, gates, boot scripts, plain page, app, sections, routes, menu, sky switch, flat state, signs | every fact readable at 360 and 1440, three moods, keyboard only |
| 5 | Pages: About (map data and chart, tower, helix), Projects, project pages, Contact and its mast; first screens | browser tests pass; LCP under 2.5 s on the phone profile |
| 6 | Contact endpoint, metadata, preview images, icons, résumé PDF, headers, local server | header test, form tests |
| 7 | Lab: gate, login, invites, Google, pages, flags, terminal | gate tests, including those that must be refused |
| 8 | Analytics, profiles, hours, settings, dashboard | tests with an in-memory store and one that runs the SQL shapes; sample dashboard looked at |
| 9 | Scene I: renderer, paths, scroll, plan with river and metro, kit, designs, surfaces, sky, backdrop, haze, moods | no building in the way anywhere on the route, on the quays or at the beams |
| 10 | Scene II: the five landmarks and the Herald, the thread of roles, water, bridges, grand station, sharp words, hover and click | each stop and each role looked at in three moods |
| 11 | Scene III: traffic, people, trains, airships, signs, rain, steam | flights looked at every second |
| 12 | Picture: bounced light, upscaling, bloom, grade; tiers, governor, worker, loading stages | measured times for each tier |
| 13 | Opening, stills, mist, nameplate; plates placed by the scene | first visit filmed on both shapes |
| 14 | Flight, photo mode, gates of light, limits, sensors, drones | a route flown into walls does not pass through; one through the grand station touches nothing |
| 15 | The films | Part 18 |
| 16 | Hardening: whole test matrix, axe, contrast, Lighthouse, disposal, slow network, no network | Part 20 |
| 17 | Documents and final report | Part 21 |

**Milestones 4 to 8 alone are a complete, shippable site.** So if you must stop, it is after a milestone, never in the middle of the scene.

## 19.1 Look at your work

From milestone 4 on, take screenshots and look at them: 1440x900 and 390x844, night, dusk and day. For the scene also every second of each flight. A debug address helps: `?at=<timeline>&mood=<mood>&quality=<tier>&ui=0`, in dev only. Write `npm run look -- <folder> <name=T | name=x,y,z>x,y,z> …` early: with the dev server running it takes pictures of the scene from a place on the timeline, or from one point towards another, and prints the milliseconds a frame took; settings choose mood, tier and lens. Use it to see river, stations, backdrop and walls from where nobody stands on the route.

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
- [ ] The site has been looked at with the small and the large fixture of 4.4, at 390 and 1440 px.
- [ ] No placeholder or sample person is in the built site.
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
18. Asking the server whether a film is there cost up to 2.7 s before anything began. The build knows.
19. One long film with seeks stood still for 2 s after the gates. Short clips, the next one fetched ahead, do not.
20. Waiting 7 s for the 3D city on strong computers felt frozen. The picture comes first, the city on request.
21. What moves while the city is built must run on the compositor, or it stands still for a third of a second at a time.

---

# Part 21. Documents and final report

Write, short and tested by following them once:

- `README.md`: what it is, requirements, scripts, structure. `src/content/README.md`: every field of the content file.
- `docs/HANDBOOK.md`: recipes for the owner: add, edit or hide a project; add a role or skill; change colours, words, the default flag values; update the résumé (`npm run resume`, or an own PDF); send an invite; tag links with UTM; what to do when CI fails.
- `docs/DEPLOY.md`: step by step for Vercel: import the repository (framework Astro, build command left to `vercel.json`), settings with what each is for, Resend, lab login, Google keys, Neon and the daily job, preview protection for Lighthouse, checking a deploy with `curl`, rolling back, publishing films, moving to an own domain.
- `docs/SCENE.md`: a map of the engine and how to change it. `docs/DECISIONS.md`: what you chose and why.

End with a report, plain and short:

1. What was built, by milestone.
2. The results of verify, browser tests and Lighthouse, with numbers and the machine they ran on.
3. What was not done or could not be checked, and why.
4. Which texts you wrote yourself, for the owner to check, and which optional items are missing.
5. What the owner does next, in order, with exact commands and links into `DEPLOY.md`.

Say nothing works that you have not seen working.

---

# Appendix A. Files to unpack

None of these holds data about the owner.

#### FILE: package.json
~~~~~json
{
  "name": "portfolio",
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
    "look": "node scripts/look.ts",
    "resume": "node scripts/build-resume.ts",
    "map": "node scripts/build-map.ts",
    "diagrams": "node scripts/diagrams.ts",
    "github": "node scripts/fetch-github.ts",
    "private": "node scripts/check-private.ts",
    "lab-password": "node scripts/lab-password.ts",
    "invite": "node scripts/make-invite.ts",
    "db:setup": "node scripts/db-setup.ts",
    "db:sql": "node scripts/db-sql.ts",
    "film:clips": "node scripts/film-clips.ts",
    "film:pack": "node scripts/film-pack.ts",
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
    "@types/topojson-client": "3.1.5",
    "eslint": "10.16.0",
    "eslint-plugin-astro": "3.2.3",
    "globals": "17.15.0",
    "jsdom": "31.0.1",
    "prettier": "3.10.1",
    "prettier-plugin-astro": "1.1.2",
    "satori": "0.64.3",
    "sharp": "0.35.6",
    "topojson-client": "3.1.0",
    "typescript": "6.0.3",
    "typescript-eslint": "8.74.0",
    "vitest": "5.1.2",
    "world-atlas": "2.0.2",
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
owner/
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
# Optional sender, e.g. "Your Name <contact@example.com>", once the domain is verified in Resend.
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
# 1 when building with the films of the city in public/city-video/. Empty: everybody gets the live city.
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

#### FILE: docs/content.template.yaml
~~~~~yaml
# ALL THE WORDS AND FACTS ON THE SITE. Copy to src/content/content.yaml and replace every REPLACE.
# Lists with one entry here take as many as there are. Leave out a list's entries, or a field marked
# optional, when there is nothing true to put there.
#
# YAML: indentation has meaning; long text goes under `>-`; quote text with ": " or " #" in it.

# PROFILE
profile:
  name: REPLACE
  title: REPLACE # "Short role — more", the part before the dash is used alone in titles
  tagline: REPLACE # one sentence under the name on the home page
  summary: REPLACE
  location: REPLACE # City, Country
  timeZone: REPLACE # such as Europe/Paris: the lab's days are the owner's days
  email: REPLACE
  domain: localhost # the site's address, without https://
  resume: /resume.pdf
  monogram: REPLACE # up to three letters

# SOCIALS: the email address itself comes from the profile
socials:
  - { type: link, id: REPLACE, label: REPLACE, icon: REPLACE, handle: REPLACE, url: REPLACE }
  - { type: email, id: email, label: Email, icon: mail }

# NAV: the lab, privacy and 404 pages
nav:
  items:
    - { label: About, href: /about }
    - { label: Projects, href: /projects }
    - { label: Experience, href: /experience }
    - { label: Skills, href: /skills }
    - { label: Contact, href: /contact, variant: primary }
  resume: { label: Resume, href: /resume.pdf }

# CITY: the words on the home, About, Projects and Contact pages
city:
  brand: gold # or teal
  # What stands on the turntable at Projects, in a sentence or two. Optional.
  showpiece: >-
    An original streamlined concept car, cream and deep red.
  # Up to three. `value` must also be a metric of the role or project in `from`.
  stats:
    - { from: REPLACE, value: REPLACE, label: REPLACE, short: REPLACE }
  toolbelt: [] # skills shown as tools, named exactly as under `skills`
  shortSkillNames: {} # full name: [shorter names], for the helix
  # The buttons that narrow the projects: a category's id and its label. Up to five.
  filters:
    - { id: REPLACE, label: REPLACE }
  copy:
    # A first visit begins before the city's gates: what a screen reader says as they open.
    gates:
      said: Opening the gates
    # The bar: one click from anywhere on the home page to what matters. `/#...` is a stop. Leave out what the owner does not have.
    ways:
      label: Quick links
      items:
        - { label: Projects, href: /#projects }
        - { label: Experience, href: /#about }
        - { label: Résumé, name: Résumé (PDF), href: /resume.pdf }
        - { label: Contact, href: /#contact }
    flying:
      loading: Getting the city ready to fly
      failed: The city did not load. Please try again.
      stages:
        start: Waking the city
        plans: Reading the plans
        steel: Cutting the steel
        towers: Raising the towers
        sky: Painting the sky
        lamps: Lighting the lamps
        trial: Trying it out
        rest: Filling in the far streets
      # known before anything is loaded
      modest:
        title: Flying may stutter here
        text: >-
          This computer’s graphics are modest. The city you fly through may stutter and look less
          sharp than the film.
      # measured, at the lowest picture quality
      slow:
        title: The city runs slowly here
        text: >-
          Even at its lowest picture quality, flying will stutter on this computer.
      anyway: Fly anyway
      stay: Stay
    panels:
      contact: Get in touch.
      contactLede: Write to me about a role or a project. I reply by email.
    # A line to an entry; each fills its column by itself.
    headlines:
      experience: [REPLACE] # such as how long, how many roles
      projects: [Things, I’ve built]
      skills: [Skills and tools]
      contact: [Say hello]
    about:
      intro: { text: REPLACE, story: REPLACE }
      experienceTitle: REPLACE
      strengths:
        title: What I’m good at
        items:
          - { title: REPLACE, text: REPLACE }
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
          - { who: If you’re hiring, text: REPLACE, link: { label: Read my résumé, href: /resume.pdf } }
      contact:
        title: Say hello
        text: Write to me about a role or a project. Use the form, or email me directly.
        button: Send me a message
      map:
        label: REPLACE # shown while the pins are too close to tell apart
        steps: # three: region, country, city
          - { place: REPLACE, title: REPLACE }
          - { place: REPLACE, title: REPLACE }
          - { place: REPLACE, title: REPLACE, text: REPLACE }
        pins: # city level only, never an address
          - { place: REPLACE, note: REPLACE, lon: 0, lat: 0, side: left }
    footer: { text: Have a role or a project in mind?, link: Get in touch }
    projectsPage:
      title: Things I’ve built
      text: REPLACE
      more: { title: Want to know who built them?, button: Get to know me }
    contactPage:
      title: Say hello
      text: >-
        Write to me about a role, a project you have in mind, or something I’ve built. A few lines
        are enough: what it is, and how I can help. I reply by email.

# EXPERIENCE: one entry per role. `anchor` is the link: /experience#<anchor>. No `end`: still there.
experience:
  - org: REPLACE
    role: REPLACE
    anchor: REPLACE
    period: { start: REPLACE, end: REPLACE } # YYYY-MM
    summary: REPLACE # one to three short sentences: what the role's pane in the city shows
    bullets: [REPLACE] # full sentences: the whole story, on /experience
    highlights: [REPLACE]
    metrics:
      - { value: REPLACE, label: REPLACE }
    skills: [REPLACE] # named exactly as under `skills`

# PROJECTS: `slug` is the address: /projects/<slug>. `visibility`: public, unlisted or lab.
projects:
  - title: REPLACE
    slug: REPLACE
    summary: REPLACE
    searchDescription: REPLACE # optional: when the summary is over 165 characters
    role: REPLACE # optional
    period: { start: REPLACE, end: REPLACE } # optional
    category: [REPLACE]
    stack: [REPLACE]
    metrics:
      - { value: REPLACE, label: REPLACE }
    links: { site: REPLACE, github: REPLACE, demo: REPLACE } # each optional
    order: 1
    visibility: public
    card:
      name: REPLACE # up to 20 characters
      kind: REPLACE
      tagline: REPLACE # up to 100
      tags: [REPLACE]
      visual: signal # layers, scan, trace, pipeline, site, network, chart, document or signal
      demo: REPLACE # up to 80: what the moving drawing shows
      accent: '#7fb2ff' # another for each project
    body: |
      ## Problem

      TODO(owner): What was the problem?

      ## Approach

      TODO(owner): What did you do, and why that way?

      ## Architecture

      TODO(owner): How do the parts fit together?

      ## Results

      TODO(owner): What came of it, and how was it measured?

      ## What I learned

      TODO(owner): What would you do differently?

  # Not a real project: it only shows that lab projects stay behind the login. Keep it.
  - title: Lab Sample
    slug: lab-sample
    summary: Placeholder that exists only to exercise lab visibility. Not a real project.
    category: [sample]
    order: 99
    visibility: lab
    body: |
      ## Problem

      Placeholder. This page renders only under `/lab/projects/lab-sample`.

# SKILLS: `usedIn` lists the projects (slug) and roles (anchor) where it was used, if that is known.
skills:
  - id: REPLACE
    label: REPLACE
    items:
      - { name: REPLACE, usedIn: [] }

# ACHIEVEMENTS: `award: true` only for prizes. Use [] for none.
achievements:
  - id: REPLACE
    award: true
    title: REPLACE
    event: REPLACE
    year: 2000
    description: REPLACE
    short: { title: REPLACE, text: REPLACE }

# EDUCATION: use [] for none.
education:
  - id: REPLACE
    institution: REPLACE
    location: REPLACE
    degree: REPLACE
    period: { start: REPLACE, end: REPLACE }
    grade: REPLACE # optional
    honors: [] # optional

# LAB: what the private pages start with. All optional.
lab:
  profiles: [] # - { kind: github, username: …, name: GitHub, link: https://… }
  hourKinds: [Work, Study, Exercise, Reading, Rest]

# PAGES: titles and descriptions for search engines, and the privacy and 404 pages.
# {name} is the name, {orgs} the organisations. Titles up to 65 characters with the name, descriptions 165.
pages:
  search:
    home: { description: REPLACE }
    about: { title: REPLACE, description: REPLACE, label: // profile }
    projects: { title: REPLACE, description: REPLACE, label: // index }
    experience: { title: REPLACE, description: REPLACE, label: // timeline }
    skills: { title: REPLACE, description: REPLACE, label: // stack }
    contact: { title: Contact, description: REPLACE, label: // open channel }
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
/* The city's page and the pages over it. Dusk is the default and wears night. Lab, privacy and 404 use tokens.json. */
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
  "pace": [1, 1.75, 1, 2],
  "flights": [
    { "name": "hero-experience", "keys": [
      {"t":0,"pos":[-10,352,1180],"look":{"point":[0,470,-1500]},"fov":42,"shift":0.12},
      {"t":2.1,"pos":[8,312,1040],"fov":49,"shift":0},
      {"t":3.2,"pos":[3,276,900],"look":{"point":[66,251,636]},"fov":48,"shift":0.06},
      {"t":4.0,"pos":[-3,258,800],"fov":45,"shift":0.13},
      {"t":6.0,"pos":[2,251.5,711],"look":{"point":[66,251,636]},"fov":46,"shift":0.19}
    ] },
    { "name": "experience-projects", "keys": [
      {"t":0,"pos":[2,251.5,711],"look":{"point":[66,251,636]},"fov":46,"shift":0.19},
      {"t":1.9,"pos":[-20,238,612],"look":{"ahead":1},"fov":52,"shift":0},
      {"t":3,"pos":[-6,186,438],"look":{"ahead":0.9},"fov":56,"shift":0},
      {"t":4.15,"pos":[6,150,240],"fov":56,"shift":0},
      {"t":5.15,"pos":[34,137,142],"fov":56,"shift":0},
      {"t":6.1,"pos":[98,126,125],"look":{"point":[260,97.1,120]},"fov":52,"shift":0.04},
      {"t":6.95,"pos":[176,114,137],"fov":48,"shift":0.1},
      {"t":7.7,"pos":[226,103.5,139.2],"look":{"point":[260,97.1,120]},"fov":44,"shift":0.14},
      {"t":9.2,"pos":[253.4,97.7,124.6],"look":{"point":[260,97.1,120]},"fov":40,"shift":0.18}
    ] },
    { "name": "projects-skills", "keys": [
      {"t":0,"pos":[253.4,97.7,124.6],"look":{"point":[260,97.1,120]},"fov":40,"shift":0.18},
      {"t":1.8,"pos":[238,110,131],"look":{"point":[260,97.1,120]},"fov":46,"shift":0.06},
      {"t":3.4,"pos":[205,168,128],"look":{"point":[236,118,60]},"fov":54,"shift":0},
      {"t":5.1,"pos":[186,238,40],"fov":56,"shift":0},
      {"t":6.6,"pos":[160,292,-150],"look":{"ahead":1.3},"fov":55,"shift":0},
      {"t":8.0,"pos":[104,326,-370],"look":{"point":[150,325,-760]},"fov":50,"shift":-0.05},
      {"t":9.3,"pos":[60,331,-560],"fov":48,"shift":-0.03},
      {"t":11.4,"pos":[40,330,-640],"look":{"point":[150,322,-760]},"fov":56,"shift":-0.03}
    ] },
    { "name": "skills-contact", "keys": [
      {"t":0,"pos":[40,330,-640],"look":{"point":[150,322,-760]},"fov":56,"shift":-0.03},
      {"t":1.9,"pos":[-6,352,-770],"fov":53,"shift":0},
      {"t":3.4,"pos":[-14,346,-910],"look":{"point":[0,44,-1430]},"fov":52,"shift":0},
      {"t":5.1,"pos":[-30,350,-1065],"look":{"point":[0,48,-1435]},"fov":54,"shift":0},
      {"t":6.3,"pos":[-120,445,-1180],"look":{"point":[-2,330,-1490]},"fov":56,"shift":0},
      {"t":7.5,"pos":[-252,610,-1285],"look":{"point":[6,815,-1500]},"fov":56,"shift":0},
      {"t":8.4,"pos":[-284,735,-1430],"look":{"point":[6,815,-1500]},"fov":56,"shift":0},
      {"t":9.5,"pos":[-212,796,-1625],"look":{"point":[6,815,-1500]},"fov":56,"shift":0},
      {"t":10.5,"pos":[-40,830,-1727],"look":{"point":[6,815,-1500]},"fov":56,"shift":0},
      {"t":11.5,"pos":[135,878,-1690],"look":{"point":[6,815,-1500]},"fov":56,"shift":0},
      {"t":12.4,"pos":[250,900,-1560],"fov":56,"shift":0},
      {"t":13.25,"pos":[258,858,-1405],"fov":56,"shift":0},
      {"t":14.35,"pos":[170,768,-1205],"look":{"ahead":1.6},"fov":56,"shift":0},
      {"t":16,"pos":[2,652,-880],"look":{"ahead":1.6},"fov":56,"shift":0},
      {"t":17.75,"pos":[-168,548,-560],"look":{"ahead":1.4},"fov":54,"shift":0},
      {"t":19.35,"pos":[-262,489,-318],"fov":53,"shift":0},
      {"t":20.3,"pos":[-290,472.6,-249.6],"look":{"point":[-420,469,-248]},"fov":55,"shift":0},
      {"t":21.3,"pos":[-302.4,470.0,-245.2],"fov":57,"shift":0.04},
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
