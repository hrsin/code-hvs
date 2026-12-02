# PHASE 09: Private lab, feature flags, AI/RAG/agentic future slots

> Standalone prompt. Paste it whole into a fresh Claude Code session at the repo root.

## Context
The owner wants to test unreleased projects on the live site **without public access unless he allows it**, and to prepare clean, flag-gated slots for future RAG, agentic and ML showcases. Security matters here: be careful and explicit.

## Preflight (mandatory)
1. Read `CLAUDE.md`, `docs/PROGRESS.md` and `docs/DECISIONS.md`.
2. Read `docs/PROJECT_BRIEF.md` **§12, §13, §3 (/lab), §15 (SEO)**.
3. `git status`, `git log --oneline -10`; confirm `phase-08-complete`. Handle interruptions via `00-RESUME.md`.
4. Copy T1–T9 into the task board, print the Preflight Report, plan and a **threat model** (5–8 bullets: brute force, cookie theft, token leakage via referrer, indexing, cache leaks), then wait for "go".

## Tasks (CLAUDE.md §1.2 for each)

**T1: Auth core (`src/core/lab/auth.ts`, framework-free, Web Crypto)**
- `signSession({ iat, exp, scope })` and `verifySession(token)` (HMAC-SHA256 with `LAB_SECRET`, base64url, constant-time compare, expiry check). `signInvite({ exp, scope: string[] })` and `verifyInvite`. The password check uses a constant-time compare against `LAB_PASSWORD`.
- ✅ Unit tests: valid, expired, tampered, wrong scope, wrong secret.

**T2: Middleware gate (`src/middleware.ts`)**
- For `/lab/**` except `/lab/login` and `/lab/invite`: require a valid `lab_session` cookie (httpOnly, Secure, SameSite=Lax, Path=/lab, 7-day max). Otherwise redirect to `/lab/login?next=…`, validating that `next` is a same-site `/lab` path (no open redirect).
- Every `/lab` response gets `X-Robots-Tag: noindex, nofollow`, `Cache-Control: private, no-store` and `Referrer-Policy: no-referrer`.
- All lab pages use `prerender = false`.
- ✅ e2e: unauthenticated → redirect; after login → access; tampered cookie → redirect.

**T3: Login & invite routes**
- `/lab/login`: a HUD-styled password form, a POST handler, rate-limited (reuse `rateLimit.ts`, 5 tries per 15 minutes per IP) and a generic error message.
- `/lab/invite?token=…`: verify the token, set a scoped session cookie, then redirect and strip the token from the URL.
- A dev-only CLI script `scripts/make-invite.ts --days 7 --scope /lab/projects/foo` that prints an invite URL. **Never expose invite generation over HTTP.**
- `/lab/logout`.
- ✅ An invite scoped to one route can't open another lab route (test).

**T4: Lab home, lab projects, UI playground**
- `/lab`: a list of lab-visibility projects, links to `/lab/ui` (move the phase-02 playground here so it's now gated) and the AI/agent slots, plus the flag status panel.
- `/lab/projects/[slug]`: renders `visibility: lab` projects (the `lab-sample` from phase 03).
- `src/lab/README.md` + `src/lab/_template/`: how to drop in a sub-project (Astro page, framework island, or a static build served in a sandboxed `<iframe sandbox>` from `public/lab-builds/<name>/`, with that path also gated by middleware).
- ✅ `/lab/ui` is no longer public; `lab-sample` is visible only after login.

**T5: Feature flags (`src/core/flags.ts`)**
- `isEnabled(name)` merges `flags.json` defaults with `PUBLIC_FLAG_*` env overrides (build time), plus a lab-only runtime override panel (a cookie `lab_flags`, honored only with a valid lab session) so the owner can preview flagged features on production.
- Typed flag names (a union generated from `flags.json` or declared in core).
- ✅ Unit tests; toggling `aiChat` in the lab panel shows the widget only for that session.

**T6: "Ask my portfolio" chat slot (flag `aiChat`)**
- `src/core/ai/types.ts` and `chatClient.ts` (`send(messages, { signal }) → AsyncIterable<string>`), with a `MockChatClient` that streams a canned answer token by token and cites pages (e.g., "See /projects/six-layer-ecu").
- `src/ui/components/AiTerminal.astro`: a floating HUD terminal (open with a button or `/`). It has message history, streamed typing, stop and clear, `aria-live`, focus management, and a mobile full-screen sheet.
- ✅ Behind the flag; with the flag off there is zero JS cost (dynamic import).

**T7: Agent and ML demo slots**
- `/lab/agents`: an animated "agent run" timeline (steps: plan → tool call → observation → answer) rendered from mock JSON `src/lab/agents/sample-run.json`, using the design system, with filter and expand per step.
- `/lab/ml`: the component contract `src/core/ai/inference.ts` (`load(modelUrl)`, `predict(input)`), plus a placeholder UI for a "lap-time predictor" with mock output. Note ONNX Runtime Web as the future runtime; **don't install it now**.
- ✅ Both pages render with mock data, gated.

**T8: `docs/FUTURE_AI.md`**
- A concrete plan for the real RAG backend: a build-time chunker over `src/content/**` → embeddings → a vector store (options: a local JSON index, pgvector, Upstash Vector) → an `/api/chat` streaming route with retrieval and citations → guardrails (scope to the portfolio, rate limit, cost caps) → eval set (20 Q&A pairs drawn from the resume). Also: how the agent demo would record real runs, and how the ML demo would load a model.
- ✅ The document maps each step to an existing interface (`chatClient`, `inference`).

**T9: Lab security review**
- Walk through the threat model from the preflight and verify each mitigation (tests or manual checks). Confirm robots.txt and the sitemap exclude `/lab`, there's no lab content in the static `dist/` output (grep `dist/` for the lab-sample title), the cookie flags are correct, and there's no open redirect.
- ✅ The checklist is pasted into the Phase Exit Report.

## Exit checklist
- [ ] T1–T9 DONE; verify and e2e pass
- [ ] `/lab/**` is inaccessible without a session; invites are scoped and expiring
- [ ] No lab content leaks into static output, the sitemap or search engines
- [ ] Flags work at build time and per session (lab)
- [ ] AI, agent and ML slots exist behind flags with mock implementations; FUTURE_AI.md is written
- [ ] Tag `phase-09-complete`; "Next: prompts/10-quality-a11y-perf-seo.md (recommend Opus)"
