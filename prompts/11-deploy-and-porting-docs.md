# PHASE 11: Deploy to code-hvs.com & write the porting docs

> Standalone prompt. Paste it whole into a fresh Claude Code session at the repo root.

## Context
Ship the site to Vercel on code-hvs.com with CI, and write the documentation that lets the owner (or a future Claude session) maintain the site, add content, and **rewrite it in another framework** with minimal effort.

## Preflight (mandatory)
1. Read `CLAUDE.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md` and `docs/AUDIT.md`.
2. Read `docs/PROJECT_BRIEF.md` **§11, §12, §14, §16**.
3. `git status`, `git log --oneline -15`; confirm `phase-10-complete`. Handle interruptions via `00-RESUME.md`.
4. **Ask me in the preflight:** (a) Is there a GitHub remote for this repo yet (name and visibility)? (b) Is the code-hvs.com DNS managed somewhere I should know about (registrar)? (c) Are the Resend key, `LAB_PASSWORD` and `LAB_SECRET` ready to add to Vercel? I will **not** push, create remote resources or change DNS without your explicit yes.
5. Copy T1–T7 into the task board, print the Preflight Report and plan, then wait for "go".

## Tasks (CLAUDE.md §1.2 for each)

**T1: CI (GitHub Actions)**
- `.github/workflows/ci.yml`: install with cache → `npm run verify` → Playwright (chromium on PRs; all browsers on main) → LHCI on the Vercel preview URL (when available). Upload the Playwright report as an artifact on failure.
- ✅ The workflow passes locally via `act`, or it's validated by syntax check if `act` is unavailable (say which).

**T2: Vercel configuration**
- `vercel.json` (or adapter config) with security headers for all routes: CSP (allowing self, the Resend API from the server only, `blob:` for workers and the WASM decoders, no `unsafe-eval` if possible; document every allowance), HSTS, `X-Content-Type-Options`, `Permissions-Policy` (gyroscope only on self) and long-cache headers for hashed assets, models and fonts.
- `docs/DEPLOY.md`: the exact steps for the owner. Connect the repo in Vercel, set the env vars (list each one with its purpose), add the domain code-hvs.com plus `www` → apex redirect, show the DNS records to add at the registrar, and how to roll back (Vercel instant rollback, plus the git tags).
- ✅ A production build works with `vercel build` locally, if the CLI is available; otherwise `astro build` with the adapter.

**T3: Deploy (only after my explicit yes)**
- Push to the remote and confirm the preview deploy, then run a smoke test against the preview URL (routes, contact via the console provider or Resend, lab gate, headers via `curl -I`). Then I promote it to production myself, or you do it if I say yes.
- ✅ The preview URL smoke results are logged in PROGRESS.

**T4: `docs/PORTING.md`: framework migration guide**
- A layer table: what's portable as-is (`src/content`, `src/design/tokens` + generated CSS, `src/core/**` and tests) and what to rewrite (`src/ui/**`, `src/pages/**`, `src/content/config.ts`, `src/middleware.ts`, `api/*`).
- Per-target recipes with a file-by-file mapping and a code sketch of mounting the scene and behaviors:
  - **React / Next.js (App Router):** `useEffect(() => { const s = createScene(ref.current, …); return s.dispose }, [])`; behaviors via a `useBehaviors(ref)` hook calling `initBehaviors`; page transitions via the View Transitions API or Framer Motion; content via a loader reading the same Markdown/JSON with the same zod schemas; the middleware port.
  - **SvelteKit:** `onMount` / actions (`use:behaviors`).
  - **Plain Vite + vanilla TS:** a direct mount.
- A "component contract" table: each UI component's props → the HTML/attributes it must output (so a port reproduces the same `data-behavior` and token contract).
- ✅ Verified by a tiny proof: `examples/vanilla-port/` (a plain Vite page that imports `src/core` and mounts the scene plus a behavior-enabled button). It must build. Keep it minimal.

**T5: Owner handbook (`docs/HANDBOOK.md`)**
- Short task-oriented recipes: add, edit or hide a project · feature it on the landing page · add a job · add a skill · change colors, fonts or motion · change one button only vs. all buttons (the three customization levels with examples) · add a behavior · add a 3D prop · switch the scene theme · add a lab project and send a reviewer an invite · toggle a feature flag · update the resume PDF · run the site locally · what to do if CI fails.
- ✅ Each recipe has been followed once by you to confirm it works (note it in the doc).

**T6: Final content check**
- Resolve or list every remaining `TODO(owner)` (grep the repo) and the email verification. Present them as one checklist in PROGRESS → "Questions for owner".
- ✅ The list is complete.

**T7: Wrap-up**
- Update README badges and links, make a final `npm run verify:full`, tag `v1.0.0`, and write `CHANGELOG.md` from the phase tags.
- Set PROGRESS to "PROJECT v1.0 COMPLETE" with the next-step ideas (backlog: the mini-game, the real RAG backend per FUTURE_AI.md, a WebGPU tier, more themes).
- ✅ Tag `phase-11-complete` and `v1.0.0`.

## Exit checklist
- [ ] T1–T7 DONE; CI is green
- [ ] Deployed to a preview (and production if approved), with headers verified
- [ ] PORTING.md is proven by a building vanilla example; HANDBOOK.md recipes are tested
- [ ] All owner TODOs are listed
- [ ] Tags `phase-11-complete` and `v1.0.0`
