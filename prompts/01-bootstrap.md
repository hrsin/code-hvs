# PHASE 01: Bootstrap & tooling

> Standalone prompt. Paste it whole into a fresh Claude Code session at the repo root.

## Context
You are a senior front-end and creative-technology engineer building a 3D-first portfolio for Harshvardhan Singh (code-hvs.com). The repo currently contains only `CLAUDE.md`, `docs/` and `prompts/`.

## Preflight (mandatory; do this before any code)
1. Read `CLAUDE.md` (binding rules) and `docs/PROGRESS.md`.
2. Read `docs/PROJECT_BRIEF.md` **§1, §3, §14, §15, §16** and `docs/DECISIONS.md`.
3. Run `git status` and `git log --oneline -10`. If PROGRESS shows an interrupted task, follow `prompts/00-RESUME.md` instead.
4. Copy this phase's task list (T1–T8 below) into PROGRESS.md → "Task board". Set the current phase to `01-bootstrap` and the status to `IN PROGRESS`.
5. Print a Preflight Report and a short plan, then wait for my "go".

## Tasks
Follow CLAUDE.md §1.2 for **each** task: mark IN PROGRESS → work → verify → commit → mark DONE with the hash.

**T1: Scaffold Astro + TypeScript strict**
- `npm create astro@latest` (minimal template, TypeScript strict) into the repo root, without overwriting `CLAUDE.md`, `docs/` or `prompts/`.
- Node LTS pinned via `.nvmrc` and `engines`. Record the exact Astro version in DECISIONS.md (ADR-002).
- ✅ `npm run dev` serves a page; `npm run build` succeeds.

**T2: Directory skeleton (Brief §14)**
- Create every folder in §14, each with a `README.md` (one paragraph: purpose and import rules). Use `.gitkeep` only where a README makes no sense.
- Path aliases in `tsconfig.json`: `@core/*`, `@ui/*`, `@content/*`, `@design/*`.
- ✅ The tree matches §14; aliases resolve in a test import.

**T3: Lint, format, architecture guard**
- ESLint (flat config) + typescript-eslint + eslint-plugin-astro + Prettier (+ prettier-plugin-astro).
- **`no-restricted-imports` rule:** inside `src/core/**`, forbid `astro`, `astro:*`, `react`, `react-dom`, `vue`, `svelte` and `@ui/*`. Add a deliberate failing fixture test proving the rule fires, then remove the fixture.
- ✅ `npm run lint` passes; the rule was demonstrated (paste the error output into the commit body).

**T4: Testing setup**
- Vitest (jsdom environment for `src/core`) with one sample test. Playwright installed with config and one smoke test (`/` returns 200 and has an `<h1>`), runnable via `npm run test:e2e`. Don't add e2e to verify yet (it's slow); verify runs unit tests only.
- ✅ `npm run test` passes.

**T5: `npm run verify` script**
- `verify` = `astro check && eslint . && vitest run && astro build`. Also add `format`, `format:check` and `typecheck`.
- ✅ `npm run verify` passes from a clean clone (`git clean -xdf` is NOT allowed; just run it).

**T6: Core dependencies (record each in DECISIONS.md)**
- Install: `three` + `@types/three`, `gsap`, `lenis`, `zod`, `@fontsource/chakra-petch`, `@fontsource/inter` (or `@fontsource-variable/inter`), `@fontsource/jetbrains-mono`, `@astrojs/vercel`, `@astrojs/sitemap`.
- Configure `astro.config.mjs`: `output: 'static'` with the Vercel adapter (so individual routes can opt into SSR with `prerender = false`), sitemap integration (filter out `/lab`), `site: 'https://code-hvs.com'`.
- ✅ The build passes; DECISIONS.md has one ADR (or a grouped ADR) covering these dependencies.

**T7: Env & security baseline**
- `.env.example` with `RESEND_API_KEY=`, `CONTACT_TO_EMAIL=`, `LAB_PASSWORD=`, `LAB_SECRET=` and `PUBLIC_FLAG_AICHAT=false`. `.gitignore` covers `.env*` except `.env.example`.
- Placeholder `public/robots.txt` that disallows `/lab`.
- ✅ `git check-ignore .env.local` confirms it is ignored.

**T8: Copy source assets & first README**
- Make sure `docs/source/resume.pdf` and `docs/source/refs/*` exist (ask me if they're missing). Copy the resume to `public/resume.pdf`.
- A root `README.md` with the project description, scripts, structure overview and a link to `docs/`.
- ✅ Files are present; the README renders.

## Exit checklist (write a Phase Exit Report in PROGRESS.md)
- [ ] All tasks T1–T8 DONE with hashes
- [ ] `npm run verify` passes
- [ ] The architecture guard is proven to fire
- [ ] DECISIONS.md updated (versions + dependencies)
- [ ] No secrets committed (`git grep -i "re_" -- ':!*.example'` returns nothing meaningful)
- [ ] Tag `phase-01-complete`; PROGRESS shows `PHASE 01 COMPLETE` and "Next step: paste prompts/02-design-system.md in a fresh session"

## Handoff
End by printing: the files created (as a tree), the commit list for this phase and the next prompt to paste.
