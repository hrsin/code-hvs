# Lab Profiles Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A private `/lab/profiles` page that tracks the owner's GitHub, LeetCode and by-hand
(LinkedIn) numbers over time, with profiles as database rows the owner adds in a form.

**Architecture:** Framework-free core in `src/core/profiles/` (types and form parsing, two
fetchers with an injected `fetch`, a store interface with memory and Neon versions, refresh and
card building). The daily 03:00 UTC schedule route also refreshes profiles. A lab page renders
cards; one lab POST route handles every form.

**Tech Stack:** Astro 7, TypeScript strict, zod via `@core/zod`, `@neondatabase/serverless`
(already a dependency, ADR-075), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-18-lab-profiles-design.md`

## Global Constraints

- Private only: no public page, `activity.json` or public chart changes.
- Kinds: `'github' | 'leetcode' | 'manual'`. GitHub metrics: `followers`, `repos`, `stars`,
  `contributions`. LeetCode metrics: `solved`, `easy`, `medium`, `hard`, `ranking`,
  `contestRating`. Manual: owner-named, 1 to 8 names, each 1–40 characters.
- A missing value is `null` and shown as "–", never 0.
- One snapshot per profile per UTC day; a later one the same day replaces it. Kept forever.
- A failing feed stores `lastError` on that profile and never throws out of the refresh.
- Usernames match `^[A-Za-z0-9_-]{1,39}$`; links must be `https:` URLs.
- Without `DATABASE_URL` the page shows "Profiles aren't set up yet." (same store switch as ADR-075).
- Seeds when the table is empty: GitHub `hrsin` (https://github.com/hrsin), LeetCode `hrsin`
  (https://leetcode.com/u/hrsin/), LinkedIn manual (https://www.linkedin.com/in/harshvsingh2027;
  metrics `followers, connections, profile views, post impressions`).
- Fetch timeout 8 s per request; LeetCode via `POST https://leetcode.com/graphql`.
- Styles: tokens only. Commit trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`;
  `npm run verify` before every commit. Next ADR: ADR-076.

## Review Focus

1. One feed failing (LeetCode 403, HTML instead of JSON, `matchedUser: null`): the other
   profiles still update, the failing card says "Couldn't update", the page renders. (Task 4.)
2. By-hand entry with empty, non-numeric, negative or huge values: empty means missing; anything
   else invalid is refused with nothing stored. (Task 1.)
3. A username or link crafted to escape the URL (`../`, `?`, `javascript:`): refused. (Task 1.)
4. The daily job and "Update now" on the same day: one snapshot for that day, latest wins. (Task 3.)
5. Removing a profile removes its snapshots; "change since 7 days ago" with only today's snapshot
   shows no change rather than an error. (Tasks 3 and 4.)

---

### Task 1: Profile types and form parsing

**Files:**
- Create: `src/core/profiles/types.ts`, `src/core/profiles/forms.ts`
- Test: `tests/unit/core/profiles/forms.test.ts`

**Interfaces:**
- Produces:
  - `type Kind = 'github' | 'leetcode' | 'manual'`; `KIND_METRICS: Record<'github'|'leetcode', readonly string[]>`.
  - `interface Profile { id: number; name: string; link: string; kind: Kind; username: string | null; metrics: string[]; lastError: string | null; updatedAt: number | null }`.
  - `type Values = Record<string, number | null>`; `interface Snapshot { day: string /* YYYY-MM-DD */; values: Values }`.
  - `type ProfileInput = Omit<Profile, 'id' | 'lastError' | 'updatedAt'>`.
  - `parseProfileForm(form: Record<string, string>): ProfileInput | null` — fields `name`, `link`,
    `kind`, `username` (automatic kinds), `metrics` (manual, comma-separated). For automatic kinds
    `metrics` is set from `KIND_METRICS`.
  - `parseValuesForm(form: Record<string, string>, metrics: string[]): Values | null` — field
    `m:<metric>`; empty → null; otherwise a finite number 0…1e12 with at most 2 decimals, else the
    whole form is refused (null).
  - `SEED_PROFILES: ProfileInput[]` (Global Constraints).

- [ ] **Step 1: Write the failing tests:** a GitHub form gets the four metrics; a manual form keeps
  its trimmed names; refused: username `../x`, `a?b`, 40 chars; link `javascript:alert(1)`,
  `http://x`; manual with 0 or 9 names; unknown kind. Values: `{ 'm:followers': '' }` → null value;
  `'12'` → 12; `'-1'`, `'abc'`, `'1e13'`, `'1.234'` → whole form null.
- [ ] **Step 2: Run** `npx vitest run tests/unit/core/profiles`. Expected: FAIL (no module).
- [ ] **Step 3: Implement** both files with zod.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(fix-list/5c): profile types and form parsing`.

### Task 2: GitHub and LeetCode fetchers

**Files:**
- Create: `src/core/profiles/github.ts`, `src/core/profiles/leetcode.ts`
- Test: `tests/unit/core/profiles/fetchers.test.ts` (fixtures inline; no network)

**Interfaces:**
- Consumes: `Values`.
- Produces:
  - `type Fetch = typeof fetch`; `class ProfileFetchError extends Error` (message is short and safe to show).
  - `fetchGithub(username: string, f: Fetch): Promise<Values>`:
    `GET https://api.github.com/users/<u>` → followers, public_repos;
    `GET https://api.github.com/users/<u>/repos?per_page=100&type=owner` → sum of
    `stargazers_count` over non-fork repos;
    `GET https://github.com/users/<u>/contributions` → `contributions` from the
    "N contributions in the last year" line (null if not found).
  - `fetchLeetcode(username: string, f: Fetch): Promise<Values>`: one GraphQL POST for
    `matchedUser { profile { ranking } submitStatsGlobal { acSubmissionNum { difficulty count } } }`
    and `userContestRanking { rating }`; `contestRating` is null when `userContestRanking` is null,
    rounded to whole numbers otherwise.
  - Both send `User-Agent: code-hvs-lab`, use `AbortSignal.timeout(8000)`, and throw
    `ProfileFetchError` on a non-2xx, non-JSON body, or `matchedUser: null` ("User not found").

- [ ] **Step 1: Write the failing tests:** GitHub fixtures (5 followers, 18 repos, stars 3+0 with a
  forked repo of 50 ignored, "123 contributions in the last year") → `{ followers: 5, repos: 18,
  stars: 3, contributions: 123 }`; the calendar page without the line → `contributions: null`;
  a 403 → `ProfileFetchError`. LeetCode fixture from the 2026-12-18 answer for `hrsin`
  (All 14, Easy 9, Medium 5, Hard 0, ranking 5000001, contest null) → `{ solved: 14, easy: 9,
  medium: 5, hard: 0, ranking: 5000001, contestRating: null }`; `matchedUser: null`, an HTML body
  and a 403 each → `ProfileFetchError`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(fix-list/5c): GitHub and LeetCode fetchers`.

### Task 3: Profile store (memory and Neon) and tables

**Files:**
- Create: `src/core/profiles/store.ts`, `src/core/profiles/neonStore.ts`, `src/core/profiles/schema.ts`
- Modify: `scripts/db-setup.ts` (run both schemas, then seed when `profiles` is empty),
  `src/ui/lib/analyticsStore.ts` (add `profileStore(): ProfileStore | null`, same URL switch)
- Test: `tests/unit/core/profiles/store.test.ts`

**Interfaces:**
- Consumes: `Profile`, `ProfileInput`, `Values`, `Snapshot`, `SEED_PROFILES`.
- Produces:
  - `interface ProfileStore { list(): Promise<Profile[]>; get(id): Promise<Profile | null>;
    create(p: ProfileInput): Promise<number>; update(id, p: ProfileInput): Promise<void>;
    remove(id): Promise<void>; putSnapshot(id, day: string, values: Values, now: number): Promise<void>;
    setError(id, message: string | null, now: number): Promise<void>;
    snapshots(id): Promise<Snapshot[]> /* by day ascending */; seedIfEmpty(seeds: ProfileInput[]): Promise<void> }`.
  - `createMemoryProfileStore(): ProfileStore`; `createNeonProfileStore(url: string): ProfileStore`.
  - Tables: `profiles (id serial pk, name, link, kind, username null, metrics jsonb, last_error null, updated_at null)`,
    `profile_snapshots (profile_id int references profiles on delete cascade, day date, values jsonb, primary key (profile_id, day))`.
    `putSnapshot` is an upsert and also sets `updated_at` and clears `last_error`.

- [ ] **Step 1: Write the failing tests** (memory store): create → list; two `putSnapshot` on the
  same day → one snapshot with the later values; `remove` drops its snapshots; `setError` then
  `putSnapshot` clears the error; `seedIfEmpty` twice → 3 profiles.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the memory store, then the Neon store with the same rules (no automated
  Neon test; ruling as in ADR-075).
- [ ] **Step 4: Run** the tests and `npm run verify`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(fix-list/5c): profile store and tables`.

### Task 4: Refresh and card data, wired to the daily job

**Files:**
- Create: `src/core/profiles/refresh.ts`, `src/core/profiles/cards.ts`
- Modify: `src/pages/api/analytics/rollup.ts` (after the rollup, in its own try:
  `refreshProfiles(profileStore, Date.now(), { github: fetchGithub, leetcode: fetchLeetcode }, fetch)`;
  the response gains `profiles: { updated, failed }`)
- Test: `tests/unit/core/profiles/refresh.test.ts`, `tests/unit/core/profiles/cards.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces:
  - `refreshProfiles(store, now, fetchers: { github; leetcode }, f: Fetch, only?: number): Promise<{ updated: number; failed: number }>` —
    every automatic profile (or only `only`); a fetcher error → `setError(id, message)`; other
    errors → `setError(id, 'Update failed')`; never throws; manual profiles skipped.
  - `profileCards(profiles: Profile[], snapshots: Map<number, Snapshot[]>, now: number): Card[]`,
    `Card = { profile: Profile; rows: { metric; value: number | null; change: number | null; series: (number | null)[] }[]; lastDay: string | null }` —
    `value` from the latest snapshot; `change` = value minus the value in the latest snapshot at
    least 7 days older (null if none or either is null); `series` = the last 90 days' values.

- [ ] **Step 1: Write the failing tests:** GitHub succeeds and LeetCode throws → `{ updated: 1,
  failed: 1 }`, LeetCode `lastError` set, GitHub snapshot stored; `only` refreshes one; a manual
  profile is never fetched. Cards: one snapshot → `change: null`; snapshots 10 days ago (5),
  3 days ago (7) and today (9) → value 9, change 4; a null value → change null.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement**, then wire the rollup route.
- [ ] **Step 4: Run** the tests and `npm run verify`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(fix-list/5c): daily profile refresh and card data`.

### Task 5: The lab page and its forms

**Files:**
- Create: `src/pages/lab/profiles.astro`, `src/pages/lab/profiles/action.ts`,
  `src/ui/lab/ProfileCard.astro`, `src/ui/lab/ProfileForm.astro`
- Modify: `src/pages/lab/index.astro` (tool tile "Profiles"), `tests/e2e/lab-home.spec.ts` or a new spec
- Test: `tests/unit/ui/profileCard.test.ts` (container render), `tests/e2e/lab-profiles.spec.ts`

**Interfaces:**
- Consumes: `profileStore()`, `profileCards`, `refreshProfiles`, the parsers.
- Produces:
  - `/lab/profiles`: "Profiles aren't set up yet." without a store; otherwise `seedIfEmpty`, the
    cards, an "Add profile" form, and per card: "Update now" (automatic), "Enter numbers"
    (manual), "Edit", "Remove".
  - `POST /lab/profiles/action` with `op` = `add | edit | remove | enter | refresh` and `id` where
    needed; 400 on a bad form, 303 back to `/lab/profiles` otherwise (Astro's checkOrigin and the
    lab gate guard it, as `/lab/flags`).
  - `ProfileCard` shows each metric, its value or "–", the change with a sign, an inline SVG
    sparkline (no chart library, tokens only), "Updated <day>" or "Not updated yet", and
    "Couldn't update: <lastError>" when set.
- [ ] **Step 1: Write the failing tests:** container render of a card with a null value ("–"), a
  change of +3, and an error line; e2e without a database: signed out → redirect to login; signed
  in → "Profiles aren't set up yet." with 200; the lab home links to `/lab/profiles`; a POST to the
  action route without a store → 503.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run verify`, then
  `E2E_PROJECTS=chromium,pixel-7 npm run test:e2e -- --reporter=line tests/e2e/lab-*.spec.ts`. Expected: pass.
- [ ] **Step 5: Commit** `feat(fix-list/5c): lab profiles page`.

### Task 6: Docs

**Files:** `docs/DEPLOY.md` (section 9: `db:setup` also creates the profile tables and seeds the
three profiles), `docs/DECISIONS.md` (ADR-076), `docs/FIX-LIST.md` (tick 5c), `docs/PROGRESS.md`,
`src/core/profiles/README.md`.

- [ ] **Step 1:** Write them. ADR-076: profiles as rows with a kind, the LeetCode risk, private
  only, kept forever, the daily job shared with ADR-075.
- [ ] **Step 2: Run** `npm run verify`. Expected: exit 0.
- [ ] **Step 3: Commit** `docs(fix-list/5c): profiles decision record and setup`.
