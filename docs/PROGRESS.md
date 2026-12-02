# PROGRESS: Live build state

> Claude updates this file after **every** task (see CLAUDE.md §1.2).
> It is the source of truth for "where are we?". Git is the source of truth for "what exists?".

## Current state
- **Current phase:** 01-bootstrap
- **Current task:** T8
- **Status:** IN PROGRESS   <!-- NOT STARTED | IN PROGRESS | BLOCKED | PHASE COMPLETE -->
- **Next step (precise):** Phase 01 exit checklist.
- **Last verify result:** PASS (2026-12-02, T8)
- **Last commit:** c4115ed

## Phase overview
| # | Phase | Status | Tag |
|---|-------|--------|-----|
| 01 | Bootstrap & tooling | ⬜ | |
| 02 | Design system (tokens, components, behaviors) | ⬜ | |
| 03 | Content layer (resume → structured data) | ⬜ | |
| 04 | App shell, loader, page transitions | ⬜ | |
| 05 | 3D engine foundation | ⬜ | |
| 06 | 3D scene content & interactivity | ⬜ | |
| 07 | Landing page sections | ⬜ | |
| 08 | Detail pages & contact | ⬜ | |
| 09 | Lab (private), feature flags, AI/RAG future slots | ⬜ | |
| 10 | Quality: a11y, perf, SEO, tests, mobile | ⬜ | |
| 11 | Deploy & porting docs | ⬜ | |

## Task board (current phase)
<!-- Claude copies the current phase's task list here at phase start.
Format: - [ ] T1 — title — STATUS (TODO | IN PROGRESS @ <time> | DONE <hash>) -->
- [x] T1 — Scaffold Astro + TypeScript strict (.nvmrc, engines, ADR-002) — DONE b8c893b
- [x] T2 — Directory skeleton per Brief §14 (READMEs, path aliases) — DONE 0e1fead
- [x] T3 — ESLint flat + typescript-eslint + astro + Prettier; core import guard proven — DONE 6abd843
- [x] T4 — Vitest (jsdom) sample test; Playwright smoke test via `test:e2e` — DONE 46d78b2
- [x] T5 — `npm run verify` + format, format:check, typecheck scripts — DONE a41eee5
- [x] T6 — Core deps (three, gsap, lenis, zod, fonts, vercel, sitemap) + astro.config — DONE f87e15d
- [x] T7 — `.env.example`, `.gitignore` for `.env*`, robots.txt disallowing /lab — DONE 5e4c5b0
- [x] T8 — Copy resume to public/, root README.md — DONE c4115ed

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

## Phase exit reports
<!-- Claude appends one report per finished phase: each acceptance criterion with ✅/❌ and evidence. -->

## Backlog (ideas parked for later; do not do them now)
- Interactive mini-game / "stay longer" feature (explicitly deferred by owner).
- Phase 11: re-run `npm audit`; `@astrojs/vercel` 12 pulls vulnerable `path-to-regexp` + `tar` (build-time only, ADR-006).
