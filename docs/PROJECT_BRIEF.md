# PROJECT BRIEF: code-hvs.com portfolio

> The single source of truth for **what** to build. `CLAUDE.md` says **how** to work. The phase prompts said **when**; they are in git history (ADR-129).
> Section numbers (§) are referenced by the phase prompts. Don't renumber them.

---

## §1 Owner, audience, goals

**Owner:** Harshvardhan Singh, a software engineer (systems, data processing, performance optimization) based in Mumbai, India.
**Domain:** code-hvs.com · **GitHub:** github.com/hrsin · **LinkedIn:** linkedin.com/in/harshvsingh2027

**Audiences (in priority order):**
1. Recruiters and hiring managers for embedded/firmware, systems, data and AI-engineering roles. They skim in under 60 seconds.
2. Engineers reviewing depth. They open project detail pages and GitHub.
3. Collaborators and teams (Formula Student, startups).

**Goals:**
- G1: Within 5 seconds, show *who he is and what he does* (embedded + software + AI) with a memorable 3D first impression.
- G2: Showcase **web design skill** through the site itself (craft, motion, interaction), **embedded skill** through project content and scene props, and **agentic/AI skill** through projects plus a future live AI demo (§13).
- G3: Make contact frictionless from every page.
- G4: Be maintainable, scalable and **portable** to another framework (§16).

---

## §2 Content inventory (seeded from `docs/source/resume.pdf`; never invent beyond this)

### Profile
- Name: Harshvardhan Singh
- Title: Software Engineer, Systems, Data Processing & Performance Optimization
- Location: Mumbai, India
- Email: **VERIFY** (`code.hvs@gmail.com`). Store it once in `profile.json`.
- Phone: private. Not in this repository or on the site (ADR-072).
- Summary: Software engineer with hands-on experience building reliable, performance-oriented systems across embedded software, data acquisition and intelligent applications. Strong foundation in systems programming, data processing and hardware–software integration, with an interest in scalable infrastructure, machine learning and data-intensive applications.

### Experience (all at Orion Racing India, a Formula Student EV team)
1. **Lead, Embedded Systems & Driverless Team** (Mar 2025 – Sept 2026)
   - Architected the sensing, control and communication pipeline for the team's 4th and 5th Formula Student EV prototypes, coordinating 5+ engineering sub-teams.
   - Developed the perception pipeline using MRS1000 LiDAR and stereo-vision cameras for driverless environment sensing.
   - Consolidated 5+ 2-layer PCBs into a single 6-layer mixed-signal PCB, migrating from Arduino Mega to STM32H753 and integrating CAN FD, USB FS, 2.4 GHz and LoRa. Result: 20x faster processing and 8x faster inter-node data transfer.
   - Standardized ECU hardware–firmware interfaces and integration reviews, reducing cross-team integration issues.
2. **Senior Data Acquisition Engineer** (Apr 2024 – Jan 2025)
   - Real-time capture of 190+ sensor channels at 100% uptime across all FSA 2024 competition days, using a CAN-based DAQ architecture.
   - About 60% less post-session data prep, through data-logger configuration and custom DBC files.
   - Lap analysis 3x faster, through automated Python filtering, decoding and evaluation pipelines.
   - Supported the FSA 2024 Endurance completion, a first for an Indian EV team.
3. **Senior BMS Firmware Engineer** (Sept 2023 – Apr 2024)
   - 40% fewer cell faults and 25% longer average run time, through state-estimation and thermal-protection firmware for a master/slave BMS.
   - BMS monitoring firmware (cell voltage, temperature, HV parameters) that passed Technical Inspection at Formula Student Austria.
   - A Python/Tkinter GUI for live CAN-decoded BMS visualizations, making debugging 2.5x faster.

### Projects (slug → summary; `category` tags in brackets)
- `driverless-perception`: Driverless Perception Pipeline. Fused MRS1000 LiDAR and stereo-vision data in real time for the first driverless prototype. [embedded, perception, robotics]
- `six-layer-ecu`: Custom 6-Layer Mixed-Signal ECU. Five or more 2-layer PCBs became one 6-layer board, moving from Arduino Mega to STM32H753 (20x processing, 8x inter-node transfer). [embedded, hardware, pcb]
- `lap-analysis-toolchain`: Automated Lap-Analysis Toolchain. Python pipelines for filtering, decoding and evaluation, making lap analysis 3x faster. [data, python]
- `orion-website`: Orion Racing India Website. React, Node.js, JavaScript and Vercel. A responsive team site for projects, recruitment and sponsors. [web]
- `verse-job-tracker`: Verse, a personal job tracker. React/Electron desktop app with a PostgreSQL backend, and Google Gemini LLM parsing of job postings and resumes for AI-driven skill analysis. [web, ai, agentic]
- Plus: pull additional public repos from github.com/hrsin **only if the owner approves** (phase 03 asks).

### Education
- K J Somaiya College of Engineering, Mumbai. B.Tech, Electronics and Computer Programming (Aug 2023 – Aug 2027). CGPA 8.98/10 (through Semester 6). Honors in Data Science & Machine Learning.

### Skills (group → items)
- Software: Python (Tkinter, data pipelines), Rust, C/C++, Git, Linux & Shell Scripting, React, JavaScript, Node.js, Flutter, Dart
- Embedded & Firmware: RTOS, STM32CubeIDE, Arduino, SPI/I2C/UART, Mixed-Signal Multi-Layer PCB Design, Altium
- Data & Networking: CAN Bus / DBC (Vector CANalyzer, CANdb++), asammdf GUI, ROS, SQL
- AI/ML: PyTorch, NumPy, Pandas, scikit-learn, Data Analysis & Visualization, RAG, Docker, ML fundamentals
- Web/Design (demonstrated by this site): Astro, TypeScript, Three.js/WebGL, GSAP, design systems, motion design

### Achievements
- **Best Firmware Award**, Formula Bharat 2026, among 40+ national EV teams.
- Led the Software team at Orion Racing India, one of only 2 Indian teams (of 60+ international entries) to qualify for and complete the **Formula Student Austria 2024 Endurance** event.

### Interests (for scene flavor; owner may edit)
Formula Student / motorsport, driverless robotics, sci-fi worlds (Interstellar, Dune, Blade Runner, cyberpunk anime, Warhammer 40K aesthetics), AI agents.

---

## §3 Information architecture & routes

| Route | Purpose |
|---|---|
| `/` | Landing: 3D hero → Projects (featured) → Experience timeline → Skills → Contact CTA. Concise. |
| `/projects` | All projects, filterable by category tag. |
| `/projects/[slug]` | Project detail: problem → approach → architecture → results (metrics) → stack → links → gallery. |
| `/experience` | Full timeline with every bullet, plus achievements and education. |
| `/skills` | Skill groups with proficiency/context ("used in: project X"), plus the tools constellation. |
| `/contact` | Contact form, direct email, socials, resume download. |
| `/lab/**` | **Private** sandbox for unreleased projects and demos (§12). Gated, noindex. |
| `/404` | Themed "signal lost" page with a link home. |

**Nav bar (every page):** logo/monogram "HVS" → home · Projects · Experience · Skills · Contact (as a primary button) · "Resume" download icon. On mobile it collapses to a full-screen animated menu. The active route is indicated.

---

## §4 Visual direction & scene concept

**Primary theme: "Neon Megacity Command Deck."** Night-time cyberpunk/Blade-Runner megacity seen from a high rooftop command deck. It mixes in:
- **Blade Runner / Dune:** an amber dust haze on the horizon, brutalist monolith megastructures, volumetric light shafts.
- **Interstellar:** a vast ringed singularity/black hole with an accretion-disk glow hanging low in the sky. It is the "far horizon" focal point.
- **Warhammer 40K (gothic-industrial):** cathedral-like spires and buttressed towers in the far skyline silhouette, plus brass/iron detailing on the deck railings. These must be original forms with no insignia.
- **Cyberpunk anime:** neon kanji/katakana-style signage (original text), holographic billboards and flying vehicles with light trails.

**Reference images (in `docs/source/refs/`):**
- `ref-cyberpunk-city.png`: the overall mood. A silhouetted figure on a rooftop ledge, a dense neon city, smoke and fire in the mid-distance, a teal-magenta-amber palette. **Do not copy the brand billboards.** Our billboards show *the owner's own projects*.
- `ref-workstation-1/2.png`: a pristine white sculpted sci-fi command desk with floating monitors and an ergonomic chair. Use this as the **foreground hero prop**: the owner's workstation on the deck, with white/ivory surfaces contrasting with the neon city. Its monitors show live UI: CAN bus data, BMS cell graphs, code.

**Resume-driven scene props (each one interactive; §7.4):**
| Prop | Represents | On hover | On click |
|---|---|---|---|
| Formula Student EV on a hover-pad near the deck edge | Orion Racing, the whole experience | Rim-light pulse plus label "Orion Racing India: 3 roles" | → `/experience` |
| LiDAR unit sweeping a point-cloud scan across the street below | `driverless-perception` | The point cloud intensifies, label shown | → project page |
| A tower whose facade is a glowing 6-layer PCB trace pattern | `six-layer-ecu` | Traces animate as signals flowing | → project page |
| Light streams between buildings shaped like CAN frames (data packets) | DAQ, 190+ channels | Packets slow down and show hex IDs | → `lap-analysis-toolchain` |
| Battery-cell skyscraper with cell-voltage bars | BMS firmware | Bars "charge" up | → `/experience#bms` |
| Holographic billboards (3–5) | Featured projects (incl. Verse, Orion website) | Glitch-in reveal | → project page |
| Workstation monitors | Skills / "about" | The screen zooms slightly | → `/skills` |
| Trophy hologram on the desk | Best Firmware Award, FB 2026 | Spins | → `/experience#achievements` |
| Ringed singularity in the sky | "Future: AI/agentic lab" | Lensing ripple | → `/lab` teaser or a "coming soon" toast |

**Theme system:** all colors, fog, light and post-processing values for the scene live in `src/core/scene/themes/neonMegacity.ts`. Phase 06 also creates a second, lighter theme stub, `desertDune.ts` (Dune/Interstellar desert at dusk), to prove themes can be swapped. Switching themes is one function call.

---

## §5 Design tokens (dark theme, AA-compliant)

Source of truth: `src/design/tokens/*.json`. A build script turns them into `src/design/generated/tokens.css` (CSS custom properties) and `tokens.ts` (typed constants for the 3D engine and JS).

### Color (semantic names; components use *semantic* tokens only)
| Token | Value | Use |
|---|---|---|
| `--color-bg` | `#07080B` | page background |
| `--color-surface-1` | `#0E1016` | cards, nav |
| `--color-surface-2` | `#151821` | elevated, hover |
| `--color-border` | `#232734` | hairlines |
| `--color-border-strong` | `#353B4D` | inputs, focus base |
| `--color-text` | `#E6E8EE` | body |
| `--color-text-muted` | `#9AA1B2` | secondary |
| `--color-text-faint` | `#6B7285` | captions (large text only) |
| `--color-primary` | `#22D3EE` | neon cyan: primary actions, links |
| `--color-primary-hover` | `#67E8F9` | |
| `--color-on-primary` | `#041014` | text on cyan |
| `--color-accent` | `#F0389B` | neon magenta: highlights, glitch |
| `--color-amber` | `#F5A524` | Dune/Blade-Runner haze, warnings, metrics |
| `--color-success` | `#34D399` | |
| `--color-danger` | `#F43F5E` | |
| `--color-focus` | `#22D3EE` | 2px focus ring + 2px offset |
| `--glow-primary` | `0 0 12px rgb(34 211 238 / .45)` | neon glow |
| `--glow-accent` | `0 0 12px rgb(240 56 155 / .45)` | |

Phase 02 must **verify contrast programmatically** (a script or a unit test) for every text/background pair and log the ratios.

### Typography (self-hosted via @fontsource; `font-display: swap`; subset)
- Display/headings: **Chakra Petch** (600/700). Technical, angular, cyber without the Orbitron cliché.
- Body/UI: **Inter** (400/500/600), or **IBM Plex Sans** if preferred.
- Mono/HUD labels, data, code: **JetBrains Mono** (400/500).
- Fluid type scale using `clamp()`: `--text-xs` … `--text-6xl`, ratio about 1.25. Line height 1.5 for body, 1.1 for display.

### Spacing, radius, elevation, z-index
- Spacing: 4px base (`--space-1` = 4px … `--space-24` = 96px), plus fluid section padding.
- Radius: `--radius-sm` 4px, `--radius-md` 8px, `--radius-lg` 16px, `--radius-pill`. The HUD style uses **chamfered corners** (`clip-path`) as a variant.
- z-index scale: `--z-canvas` 0, `--z-content` 10, `--z-nav` 100, `--z-overlay` 500, `--z-loader` 1000, `--z-cursor` 1100.

### Motion
- Durations: `--dur-instant` 80ms, `--dur-fast` 150ms, `--dur-base` 250ms, `--dur-slow` 450ms, `--dur-cinematic` 900ms.
- Easings: `--ease-out` `cubic-bezier(.16,1,.3,1)`, `--ease-in-out` `cubic-bezier(.65,0,.35,1)`, `--ease-snap` `cubic-bezier(.3,1.5,.6,1)`.
- `prefers-reduced-motion: reduce` sets all durations to ≈0, disables parallax, scramble and glitch, and switches the camera to static.

---

## §6 Component system: global edits plus per-instance features

**Requirement:** edit one Button and every button changes. Also be able to give *one* instance extra features. The same applies to links, text, sections, cards and any interactive element.

### Three levels of customization
1. **Global (all instances):** edit tokens (`src/design/tokens`) or the component file (`src/ui/components/Button.astro` + `button.css`). Components read **component-level tokens** that default to semantic tokens:
   ```css
   .btn { --btn-bg: var(--color-primary); --btn-fg: var(--color-on-primary); --btn-radius: var(--radius-md); ... }
   ```
2. **Variant (a group of instances):** `variant="primary|ghost|hud|danger|link"` and `size="sm|md|lg"`. Implemented with `data-variant` / `data-size` attribute selectors.
3. **Instance (one element):**
   - Style override via component tokens: `style="--btn-bg: var(--color-accent)"` or the `tokens={{ bg: 'accent' }}` prop.
   - Extra classes via `class`.
   - **Behaviors:** `behaviors={['magnetic', 'glitch']}` and `behaviorOpts={{ magnetic: { strength: 0.5 } }}`. These render as `data-behavior` / `data-behavior-opts`.
   - Slots: `icon-left`, `icon-right`, default.
   - Polymorphic `as="a" | "button"` (auto `a` when `href` is given). All `...rest` attributes pass through (`aria-*`, `data-*`, `id`).

### Primitive components (`src/ui/components/`)
`Button`, `Link` (internal links use view transitions; external links get an ↗ icon plus `rel`), `Text` (polymorphic `as`, `variant="display|h1..h4|body|muted|mono|label"`), `Heading`, `Section` (id, eyebrow, title, reveal-on-scroll behavior by default), `Container`, `Card` (project card with tilt), `Tag/Chip`, `Icon` (inline SVG set), `Stat` (animated counter for metrics like "20x"), `TimelineItem`, `Input/Textarea/FormField`, `Toast`, `Tooltip`, `Modal`, `HudFrame` (chamfered sci-fi frame with corner ticks).
Every component accepts `class`, `style`, `behaviors`, `behaviorOpts` and `...rest`, documented in a JSDoc header.

### Behaviors (`src/core/behaviors/`): framework-agnostic, one file each
`magnetic` (element follows the cursor slightly), `glitch` (RGB-split on hover), `scramble` (text decode effect on hover or reveal), `tilt` (3D card tilt), `ripple` (click ripple), `reveal` (IntersectionObserver fade/slide-up), `counter` (number count-up), `parallax` (scroll-linked), `cursorLabel` (custom-cursor text on hover), `sound` (optional UI blip, **off by default**, global mute toggle).
- A registry (`registry.ts`) maps name → module. `initBehaviors(root)` scans for `[data-behavior]`, attaches each one, stores the cleanups and re-runs after every view transition (`astro:page-load`). `destroyBehaviors(root)` runs on `astro:before-swap`.
- Every behavior: respects reduced motion, is a no-op on touch where it makes no sense, and is unit-tested (attach → effect → cleanup leaves no listeners).

### Interaction states (every interactive primitive)
| State | Treatment (default Button) |
|---|---|
| Rest | solid/outlined per variant, subtle inner glow on `hud` |
| Hover | bg lighten, `--glow-primary`, 1–2px lift, scramble on label (hud variant), duration `--dur-fast` |
| Focus-visible | 2px `--color-focus` ring with offset, same glow. Never removed. |
| Active/pressed | scale .97, glow tightens, ripple from the pointer position |
| Loading | label swaps to an animated "▮▮▮" HUD progress bar, `aria-busy` |
| Disabled | 40% opacity, no glow, `aria-disabled`, cursor not-allowed |
| Success/error (form submit) | brief color flash + icon morph |

### Dev playground
`/lab/ui` (gated) renders every component × variant × state, plus behavior demos. It is the visual regression surface.

---

## §7 3D scene spec

### 7.1 Engine (`src/core/scene/`)
- Vanilla **Three.js** (latest stable). WebGL2 renderer. WebGPU is optional later, behind a flag.
- Files: `engine.ts` (renderer, loop, resize, visibility pause), `cameraRig.ts`, `quality.ts`, `loader.ts` (asset manager plus progress events), `interaction.ts` (raycasting, hover/click events), `postfx.ts`, `themes/`, `props/` (one file per prop from §4), `waypoints.ts`, `api.ts` (the public surface).
- **Public API:** `createScene(canvas, { theme, quality, reducedMotion }) → { setWaypoint(name, opts), setTheme(theme), setQuality(tier), on(event, cb), pause(), resume(), dispose() }`. Events: `progress`, `ready`, `objectHover`, `objectClick`, `error`.
- The canvas is a fixed full-viewport background (`--z-canvas`), persisted across page navigations (`transition:persist`).

### 7.2 Camera rig: "the camera is the user's mouse"
- **Mouse look:** pointer position (normalized −1..1) maps to camera yaw ±12° and pitch ±6° around the current waypoint, with critically damped smoothing (lerp ≈ 0.06/frame, frame-rate independent). There is also slight positional parallax (±0.3 units).
- **Scroll dolly (landing page):** scroll progress moves the camera along a CatmullRom spline through waypoints: `hero` (deck, looking at the city plus the singularity) → `projects` (facing the billboards) → `experience` (the EV and battery tower) → `skills` (the workstation monitors) → `contact` (upward toward the singularity). Use GSAP ScrollTrigger scrubbing.
- **Page waypoints:** each detail route sets a waypoint (e.g., `/projects` → billboards, `/experience` → EV). The camera flies there over `--dur-cinematic` during page transitions.
- **Mobile/touch:** gentle auto-drift orbit, plus optional gyroscope (only after a user gesture and permission). Drag to look.
- **Reduced motion:** a static camera per waypoint with no drift; waypoint changes cross-fade instead of flying.

### 7.3 Building the scene (no paid assets; procedural first)
- Skyline: instanced boxes with an emissive window shader (randomized lit windows, flicker), arranged in depth layers; far layers are flat cards with fog. The gothic spires are lathe/extruded silhouettes in the far layer.
- Signage: canvas-generated textures with original text (e.g., "ORION", "CAN-FD", "STM32", "推進", "データ"). No real brands.
- Singularity: a shader sphere plus a ring, using a fake gravitational lensing distortion in post or a screen-space shader.
- Atmosphere: exponential fog in the theme color, an amber horizon gradient, drifting particle dust/rain, volumetric-looking light cones (additive cone meshes).
- Flying vehicles: instanced, following splines, with light trails.
- Workstation: modeled from primitives (`ExtrudeGeometry` / rounded boxes) to echo the white sculpted desk in the refs. Its monitors use live `CanvasTexture`s showing a scrolling CAN log, BMS bars and code.
- EV: a simplified low-poly open-wheel car from primitives, or a CC0 glTF if one is found. If so, log the license in DECISIONS.md and `public/models/LICENSES.md`.
- Optional glTF assets go in `public/models/`, compressed with **meshopt or Draco**; textures as **KTX2**. Budget in §15.

### 7.4 Interactivity
- Raycast only against a list of **interactive meshes** (not the whole scene), throttled to one per animation frame.
- Hover: outline/rim glow plus a DOM tooltip (HUD-styled) positioned by projecting the 3D point to the screen. The cursor changes to the "target" style.
- Click/Enter: emit `objectClick({ id, route })`. The UI layer navigates via the view-transition router.
- **Accessibility mirror:** every interactive prop also exists as a visually hidden but focusable list of links ("Scene objects") so keyboard and screen-reader users can reach the same destinations.

### 7.5 Post-processing & quality tiers
- `postfx`: selective bloom (neon), subtle chromatic aberration, film grain, vignette. Use `three/examples` EffectComposer or the `postprocessing` library (record the choice in DECISIONS).
- `quality.ts` picks a tier: **high** (bloom + all particles, DPR ≤ 2), **medium** (DPR ≤ 1.5, fewer particles, no CA), **low** (DPR 1, no post, static skyline), **off** (a static pre-rendered poster image, `public/scene-fallback.avif`). Tier selection uses `navigator.hardwareConcurrency`, `deviceMemory`, the WebGL renderer string and a 2-second FPS probe that auto-downgrades if FPS < 45.
- The loop pauses when the tab is hidden or the canvas is fully covered.

---

## §8 Motion: loader, transitions, scroll, micro-interactions

### 8.1 Initial loader (first visit)
- A full-screen HUD "boot sequence": monogram "HVS" draws in (SVG stroke), lines of mono text type out (`> INIT ECU STM32H753… OK`, `> CAN-FD BUS 1 Mbps… OK`, `> LIDAR MRS1000 … SCANNING`, `> LOADING WORLD … 63%`) tied to **real** asset-loading progress from the scene loader, plus a progress bar.
- When ready, a "shutter" split-reveal of the scene, and the hero text scrambles in.
- Minimum 1.2s and maximum 6s (after 6s, show the content anyway; the scene fades in later). "Skip" button. On a repeat visit in the same session (sessionStorage), a short 400ms version.
- Reduced motion: a simple fade. No JS: the loader never appears (CSS checks a `.js` class).

### 8.2 Page transitions (between routes)
- Astro `<ClientRouter />` with custom `transition:animate` definitions. The outgoing page fades and slides up 24px; a scanline "wipe" overlay sweeps across (GSAP, about 600ms total); the incoming content staggers in. Meanwhile the 3D camera flies to the new route's waypoint.
- The nav, canvas and cursor are `transition:persist`. There must be **no layout jump**: reserve scrollbar space and restore or reset scroll correctly.
- Browser back/forward plays the reverse direction.
- Fallback where the View Transition API is unsupported: Astro's fallback animation; everything is still functional.

### 8.3 Scroll
- Lenis smooth scroll, integrated with GSAP ScrollTrigger. Disabled for reduced motion and when it would fight native mobile scroll.
- Section reveals (`reveal` behavior), a horizontal scroll strip for featured projects on desktop, and a timeline line that "draws" as you scroll.

### 8.4 Custom cursor (desktop, pointer:fine only)
- A small ring plus dot with lag. It grows over interactive elements, shows a label for `cursorLabel`, and becomes a crosshair over interactive 3D props. It is hidden on touch and for reduced motion (the system cursor is kept).

---

## §9 Landing page (`/`): concise and accurate

Each section is **one screen or less**, with short copy and a "View all →" link to the detail page.
1. **Hero** (over the 3D scene): name, title, a one-line value prop ("I build reliable embedded and data systems, from 6-layer ECUs to driverless perception, and the software around them."), 3 headline stats (`20x` ECU processing · `190+` sensor channels at 100% uptime · `Best Firmware`, Formula Bharat 2026), CTAs [View projects] [Contact], social icons, and a scroll cue.
2. **Featured projects:** 3–5 cards (title, one-line, 1–2 metrics, tags), with tilt + glitch-reveal. Links: card → detail, "All projects →".
3. **Experience timeline:** a vertical (mobile) or horizontal (desktop) timeline of the 3 roles. Each shows role, dates and one key result. A line draws on scroll. Link "Full experience →".
4. **Skills:** 4 grouped clusters (Software · Embedded · Data & Networking · AI/ML) as chips; hover highlights the related projects. Link "All skills →".
5. **Contact CTA:** a big HUD-framed "Open a channel" button → `/contact`, plus a copy-email button with a toast.
6. **Footer:** socials, resume download, "Built with Astro + Three.js", and a reduced-motion/sound toggle.

---

## §10 Detail pages
- `/projects`: a filter bar (All · Embedded · Data · Web · AI), animated layout changes (FLIP), cards.
- `/projects/[slug]`: a hero with title, role, dates and stack chips → sections from Markdown (Problem · Approach · Architecture (diagram image or Mermaid rendered at build time) · Results with `Stat` counters · What I learned) → links (GitHub/demo) → prev/next project. Front-matter schema in §14.
- `/experience`: the full timeline with all bullets, anchors per role (`#lead`, `#daq`, `#bms`), plus `#achievements` and `#education`.
- `/skills`: groups with context ("used in" project links) and an optional interactive constellation (2D canvas/SVG, lightweight).
- All detail pages keep the 3D background at a waypoint, dimmed (an overlay at about 70% `--color-bg`) for readability.

---

## §11 Contact
- Form: name, email, subject (select: Job opportunity / Collaboration / Formula Student / Other) and message. Validation (zod) on client and server, with inline errors. Honeypot field, a minimum-time-on-form check, and rate limiting (per IP, in-memory or Vercel KV if available).
- Server route `src/pages/api/contact.ts` (Astro on Vercel) sends through **Resend** (`RESEND_API_KEY` and `CONTACT_TO_EMAIL` env vars). Provider code sits behind an interface (`src/core/contact/provider.ts`) so it can be swapped.
- Graceful fallback: if the API fails, show a `mailto:` link prefilled with the message.
- Also: copy-email button, GitHub and LinkedIn links, resume download (`public/resume.pdf`).

---

## §12 Lab: private projects & feature flags
**Goal:** test unreleased projects and demos on the live site **without** public access unless allowed.
- Routes under `/lab/**` are server-rendered (`export const prerender = false`) and protected by `src/middleware.ts`:
  - It requires a signed, httpOnly, secure cookie `lab_session` (HMAC with `LAB_SECRET`), obtained at `/lab/login` by entering `LAB_PASSWORD` (constant-time compare; both are env vars, never committed).
  - Optional per-guest **share links**: `/lab/invite?token=…`, where the token is HMAC-signed with an expiry and optional route scope. This lets the owner give one reviewer access to one demo for N days.
  - Responses send `X-Robots-Tag: noindex, nofollow`; `/lab` is excluded from the sitemap and disallowed in robots.txt.
- **Content visibility:** each project has `visibility: public | unlisted | lab`. `public` is listed everywhere. `unlisted` is reachable by URL but not listed and is noindex. `lab` is only rendered inside `/lab/projects/[slug]`.
- **Feature flags:** `src/core/flags.ts` reads `src/content/site/flags.json` plus env overrides (`PUBLIC_FLAG_*`). Example flags: `aiChat`, `sceneThemeSwitcher`, `soundFx`, `labTeaser`, `webgpu`. Components check `isEnabled('aiChat')`.
- Lab home lists lab projects and the UI playground (`/lab/ui`), plus an "embed" template so a future project (a React app, a WASM demo, an iframe-isolated sub-app) can be dropped into `src/lab/<project>/` and mounted.

---

## §13 Future: RAG, agentic and AI/ML showcases (scaffold now, build later)
Create the **slots and interfaces** now, behind flags, with no backend yet:
- **"Ask my portfolio" (RAG chat):** a floating HUD terminal widget (flag `aiChat`). The interface is `src/core/ai/chatClient.ts` (`send(messages) → AsyncIterable<token>`). It currently returns a canned "coming soon" stream. A planned backend is documented in `docs/FUTURE_AI.md`: embed `src/content/**` at build time into a vector index, retrieve on a serverless route, and stream an LLM answer with citations to pages.
- **Agent demo slot:** a `/lab/agents` page template showing an agent's tool-call trace as an animated timeline (mock data JSON for now). Later it can show real runs.
- **ML demo slot:** a component contract for in-browser inference (ONNX Runtime Web / TensorFlow.js) with a placeholder demo (e.g., a lap-time predictor). Mock only.
- **Projects** gain an `ai` category, and the singularity in the 3D scene is the visual hook for "AI lab: coming online".

---

## §14 Directory structure (target)
```
/
├── CLAUDE.md
├── docs/  PROJECT_BRIEF.md PROGRESS.md DECISIONS.md PORTING.md FUTURE_AI.md source/
├── prompts/                       # build-from-scratch.md, the one prompt that rebuilds the site (ADR-129)
├── public/
│   ├── fonts/ (if not via @fontsource)  models/ textures/  resume.pdf  scene-fallback.avif  og/
├── scripts/                       # build-tokens.ts, check-contrast.ts, optimize-assets.ts
├── src/
│   ├── content/                   # ← portable data
│   │   ├── config.ts              # collection schemas (zod), the only Astro-specific file here
│   │   ├── projects/*.md          # front matter: title, slug, summary, role, period{start,end},
│   │   │                          #   category[], stack[], metrics[{value,label}], links{github,demo},
│   │   │                          #   cover, featured, order, visibility, sceneProp
│   │   ├── experience/*.json      # org, role, anchor, period, bullets[], highlights[], skills[]
│   │   ├── skills/skills.json     # groups[{id,label,items[{name,level?,usedIn[]}]}]
│   │   └── site/ profile.json  socials.json  achievements.json  education.json  flags.json  nav.json
│   ├── design/
│   │   ├── tokens/  color.json typography.json spacing.json motion.json z.json
│   │   ├── generated/  tokens.css  tokens.ts   (build output, committed)
│   │   └── styles/  reset.css  global.css  utilities.css
│   ├── core/                      # ← framework-agnostic TS (no astro/react imports)
│   │   ├── behaviors/  registry.ts init.ts magnetic.ts glitch.ts scramble.ts tilt.ts ripple.ts reveal.ts counter.ts parallax.ts cursorLabel.ts sound.ts
│   │   ├── motion/     presets.ts (GSAP timelines: loader, pageEnter, pageLeave), lenis.ts, reducedMotion.ts
│   │   ├── scene/      api.ts engine.ts cameraRig.ts waypoints.ts quality.ts loader.ts interaction.ts postfx.ts themes/ props/ shaders/
│   │   ├── content/    types.ts selectors.ts (pure functions over plain data)
│   │   ├── contact/    schema.ts provider.ts resend.ts
│   │   ├── ai/         chatClient.ts types.ts
│   │   ├── lab/        auth.ts (HMAC sign/verify, framework-free)
│   │   └── flags.ts  utils/
│   ├── ui/                        # ← thin Astro adapters
│   │   ├── components/  Button.astro button.css Link.astro Text.astro …
│   │   ├── layout/      BaseLayout.astro Nav.astro Footer.astro Loader.astro Cursor.astro SceneCanvas.astro TransitionOverlay.astro SceneA11yMirror.astro
│   │   └── sections/    Hero.astro FeaturedProjects.astro ExperienceTimeline.astro SkillsCluster.astro ContactCta.astro
│   ├── pages/  index.astro projects/index.astro projects/[slug].astro experience.astro skills.astro contact.astro 404.astro api/contact.ts lab/…
│   ├── lab/                       # private sub-projects (mounted under /lab)
│   └── middleware.ts
├── tests/  unit/ (vitest)  e2e/ (playwright)
└── .env.example  astro.config.mjs  tsconfig.json  eslint.config.js  package.json
```

---

## §15 Budgets & quality bars
- **Performance (mid-range laptop, landing page):** LCP < 2.5s, CLS < 0.05, INP < 200ms. Initial JS (excluding three.js) < 120 KB gzip. three.js and the scene are lazy-loaded after first paint, with the hero text in HTML (LCP is text, not canvas). Total 3D assets < 3 MB on the high tier and < 1 MB on medium. Scene at 60fps high / 45fps+ medium.
- **Lighthouse targets:** Performance ≥ 85 (with the scene), Accessibility ≥ 95, Best Practices ≥ 95, SEO 100.
- **Accessibility:** WCAG 2.1 AA, full keyboard navigation, skip link, landmarks, `aria-live` for toasts and form status, the scene mirror (§7.4), reduced motion everywhere, no seizure-risk flashing (glitch ≤ 3 flashes/s).
- **SEO:** per-page title and description, OG and Twitter images (generated per project at build time), JSON-LD `Person` + `CreativeWork`, sitemap (excluding lab), canonical URLs on code-hvs.com.
- **Browsers:** latest Chrome, Edge, Firefox, Safari (macOS + iOS), Chrome Android.

---

## §16 Portability (rewrite in another framework later)
- Content: plain Markdown/JSON plus zod schemas. Any framework can read it.
- Tokens: JSON → CSS variables. Any framework can use them.
- Logic: `src/core` is pure TypeScript and DOM. Any framework can call `createScene()`, `initBehaviors()`, `presets.pageEnter()` and `chatClient.send()`.
- Only `src/ui`, `src/pages`, `src/content/config.ts` and `src/middleware.ts` are Astro-specific. Phase 11 writes `docs/PORTING.md` with a file-by-file map for React/Next.js, SvelteKit and plain Vite.
- An ESLint rule fails the build if `src/core/**` imports a framework.

---

## §17 Reference sites (study them; don't copy)
- **kprverse.com:** an immersive anime/cyber WebGL world, a heavy cinematic loading sequence, a bold display type over 3D, a world-as-navigation feel. Take: the confidence of the 3D-first hero, the loader-as-storytelling, the HUD UI chrome.
- **persepolis.getty.edu:** a reconstructed 3D environment explored through guided camera moves and scroll-driven storytelling, elegant restrained typography, ambient atmosphere. Take: the camera choreography per section (our waypoints), the restraint of text over 3D and the readable overlays.
- Claude may WebFetch these for inspiration, but must not copy assets, code or text.

---

## §18 Out of scope (for now)
- A game-like "stay longer" mini-game (parked in the PROGRESS backlog).
- A CMS, a blog, i18n, analytics beyond simple privacy-friendly page counts (optional Vercel Analytics, behind a flag).
