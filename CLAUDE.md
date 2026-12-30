# CLAUDE.md: Standing rules for this repository

> Claude Code loads this file automatically at the start of every session.
> These rules apply to **every** phase and **every** task. If a phase prompt seems to conflict with them, these rules win: stop and ask.

## 0. Project in one line
A cinematic, 3D-first portfolio for **Harshvardhan Singh** (embedded systems, data acquisition, web, AI/agentic). It is deployed at **code-hvs.com**. The full spec is in `docs/PROJECT_BRIEF.md`.

## 1. Session protocol (resumability). Follow it exactly.

### 1.1 At the start of every session, before writing any code
1. Read `CLAUDE.md` (this file), `docs/PROGRESS.md`, and the sections of `docs/PROJECT_BRIEF.md` named by the current phase.
2. Run `git status` and `git log --oneline -10`.
3. Check whether `docs/PROGRESS.md` has a task marked `IN PROGRESS`.
   - If it does **and** the working tree is dirty, the last session was interrupted. Inspect the diff (`git diff`), decide whether the partial work is sound, then either finish it or `git stash` it and redo the task. Record what you chose in the PROGRESS session log.
   - If it does and the tree is clean, the task was probably committed but PROGRESS wasn't updated. Verify with `git log` and fix PROGRESS.
4. Run `npm run verify` (once it exists, from phase 01 onwards). If it fails, fixing it becomes the first task.
5. Print a **Preflight Report**: current phase, last completed task, next task, any interruption detected, and verify status. Then wait for approval unless the user told you to proceed.

### 1.2 For every task
1. **Before you start:** set the task to `IN PROGRESS` in `docs/PROGRESS.md` (with a timestamp).
2. Do the work. Keep tasks small: one task is one logical change and about one commit.
3. **Definition of Done.** A task is not done until all of these hold:
   - [ ] `npm run verify` passes (lint, typecheck, unit tests, build).
   - [ ] The acceptance criteria listed for the task in the phase prompt are met.
   - [ ] No rule in this file was violated. Re-scan §3–§6 against your diff.
4. Commit: `git add -A && git commit -m "<type>(phase-NN/task-M): <summary>"` (Conventional Commits).
5. **Then** update `docs/PROGRESS.md`: mark the task `DONE` with the commit hash, set the next task, and add one line to the session log. Commit that too (`chore(progress): ...`), or amend it into the task commit.
6. Never start a second task while one is `IN PROGRESS`.

### 1.3 At the end of a phase
- Run the phase's **Exit Checklist**. Fill in the Phase Exit Report in PROGRESS.md (every acceptance criterion with ✅/❌ and evidence).
- Only write `PHASE NN COMPLETE` when every item is ✅. Otherwise list what's left.
- Tag the commit: `git tag phase-NN-complete`.

### 1.4 If you sense you're running long (large context, many tool calls)
- Proactively **checkpoint**: finish or cleanly stop the current task, commit, update PROGRESS with precise "next step" notes (file names, function names, what's half-done), and tell the user they can `/clear` and say "continue from docs/PROGRESS.md" (§1.1 does the rest).

## 2. Never do these
- Never delete or rewrite git history (`reset --hard`, `push --force`, rebasing published commits) without explicit permission.
- Never commit secrets. Secrets go in `.env.local` (git-ignored); document them in `.env.example`.
- Never put real company logos or trademarks (e.g., brand billboards) or copyrighted characters/insignia from Warhammer 40K, Blade Runner, Dune, Interstellar, Cyberpunk 2077 or anime franchises into the site or scene. Make **original** designs inspired by those aesthetics.
- Never invent resume facts. All personal content comes from `src/content/**`, which was seeded from `docs/source/resume.pdf`. If data is missing, add a `TODO(owner)` and list it in PROGRESS → "Questions for owner".
- Never skip `npm run verify` before committing.
- Never install a dependency without adding a line to `docs/DECISIONS.md` (what, why, alternatives). Prefer no new dependency.
- Never silently change an earlier phase's public API (component props, content schemas, token names). If a change is needed, record it in DECISIONS.md and update all call sites in the same task.

## 3. Architecture rules (portability, so the site can be rewritten in another framework)
- **Layering (enforced by ESLint `no-restricted-imports`):**
  - `src/content/**`: data only. Everything the owner edits is in one file, `content.yaml` (ADR-100); don't write site copy into components. No code.
  - `src/design/tokens/**`: JSON design tokens, the single source of truth for color, type, spacing, radius, shadow, motion and z-index.
  - `src/core/**`: **framework-agnostic TypeScript**. It must not import from `astro`, `react` or any UI framework. It holds the 3D engine, behaviors, animation presets, utils, content-access types and feature flags.
  - `src/ui/**`: thin framework adapters (Astro components today). They may import `core`, but `core` must never import `ui`.
  - `src/pages/**`: routes only. Compose `ui` components and pass content in. No business logic.
- Styling: CSS custom properties generated from tokens and component-scoped CSS. **No hard-coded colors, durations, z-indexes or font sizes** in components; always use `var(--token)`.
- Every interactive enhancement (magnetic hover, glitch, text scramble, tilt, ripple, etc.) is a **behavior** in `src/core/behaviors/` with this signature:
  `export const name = 'magnetic'; export function attach(el: HTMLElement, opts): () => void /* cleanup */`
  Behaviors attach via `data-behavior="magnetic glitch"` and `data-behavior-opts='{"magnetic":{"strength":0.4}}'`, discovered by one initializer. (Brief §6 has the details.)
- The 3D scene is **vanilla Three.js** in `src/core/scene/`, mounted through a tiny adapter. It exposes an imperative API (`mount`, `setWaypoint`, `setTheme`, `setQuality`, `on('objectClick')`, `dispose`).

## 4. UX & visual rules
- The city opens at dusk and also has night and day, and every part of it must work in all three (ADR-134); the other pages (lab, privacy, 404) are dark. Use only the palette tokens (Brief §5) and the city's own (`src/ui/city/styles.css`). Text contrast must meet WCAG AA (4.5:1 body, 3:1 large text and UI).
- Every interactive element has hover, focus-visible, active/pressed, disabled and loading states (where relevant), all with animation and all respecting `prefers-reduced-motion`.
- Animations must never shift layout (CLS ≈ 0), block input or hide content from screen readers. The site must stay usable if WebGL is unavailable (static fallback).
- The landing page is **concise**: short, accurate statements with links to the detail pages.
- Mobile is first-class: test 360px, 768px, 1280px and 1920px widths.

## 5. Code quality
- TypeScript `strict`. No `any` without a `// reason:` comment.
- Small files (under ~250 lines). Use named exports. Comment *why*, not *what*.
- Unit tests (Vitest) for `src/core/**` logic. Playwright smoke tests for routes and key interactions (from phase 10, with a few earlier).
- Dispose everything: Three.js geometries, materials, textures and listeners, and behavior cleanups on page swap.

## 6. Communication
- Be terse between tool calls. Report at task end: what changed, the commit hash and the next task.
- If anything in a prompt is ambiguous, ask **one** concise question. Don't guess on content or irreversible actions.
- Keep `docs/DECISIONS.md` current. It is how a future session (or a future framework port) understands why things are the way they are.
