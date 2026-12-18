# Daily Hours Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The owner enters daily hours per kind in `/lab/hours`; the About page's activity chart
shows them live, merged with the GitHub column it already has.

**Architecture:** Framework-free `src/core/hours/` (form checks, store interface with memory and
Neon versions, the public payload). The chart's data helpers in `src/core/city/about/pulse/`
become a `buildActivity(rows, extra)` function (static exports kept). A cached public
`GET /api/activity` serves hours; the city app fetches it once and falls back to the build data.

**Tech Stack:** Astro 7, React 19 (city app only), TypeScript strict, zod via `@core/zod`,
`@neondatabase/serverless`, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-18-daily-hours-design.md`

## Global Constraints

- Only recorded hours are shown publicly; never sample or invented numbers (CLAUDE.md §2).
- Hours: multiples of 0.25 from 0 to 24; blank = not recorded (removes the entry); a day's total ≤ 24.
- Owner's day: time zone `Asia/Kolkata`; no future days; days from `2020-01-01`.
- Seed kinds, once ever: `coding` Coding, `gaming` Gaming, `youtube` YouTube, `socials` Socials,
  `relaxing` Relaxing. At most 12 kinds. A kind id is a slug of its name (`a-z0-9-`, 1–24),
  never `github` or `all`.
- `/api/activity`: last 366 days; `Cache-Control: public, s-maxage=600, stale-while-revalidate=3600`;
  without a database `{ kinds: [], days: [] }` with 200.
- The chart never waits on the request; on failure it shows the build data (GitHub only today).
- Same database as ADR-075/076. CSP unchanged. Styles: tokens only. Next ADR: ADR-077.
- Commit trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; `npm run verify` before each commit.

## Review Focus

1. `/api/activity` answering 500, HTML or malformed JSON: the About page chart still renders the
   GitHub data, no console error loop. (Task 4.)
2. A hours entry newer than `activity.json`'s last GitHub day: the chart's window ends on the
   later day and that day is visible. (Task 3.)
3. Hours for a kind that was later removed, or a kind with only zeros: not shown as a kind. (Task 3.)
4. A day total over 24, a 0.1 step, a negative, a future day, a malformed date in the form:
   refused, nothing stored. (Task 1.)
5. A kind named "GitHub" or "All" or a duplicate: refused, so it can't collide with the chart's
   own ids. (Task 1.)

---

### Task 1: Hours types and form checks

**Files:** Create `src/core/hours/types.ts`, `src/core/hours/forms.ts`. Test `tests/unit/core/hours/forms.test.ts`.

**Interfaces — Produces:**
- `interface Kind { id: string; name: string }`; `type DayHours = Record<string, number | null>`;
  `interface Entry { day: string; kind: string; hours: number }`.
- `HOURS_TIME_ZONE = 'Asia/Kolkata'`; `ownerToday(now: number): string` (YYYY-MM-DD in that zone).
- `isDay(s: string, today: string): boolean` — real calendar date, `2020-01-01` ≤ s ≤ today.
- `parseHoursForm(form: Record<string,string>, kinds: Kind[]): DayHours | null` — fields `h:<kindId>`;
  blank → null; else multiple of 0.25 in 0…24; sum ≤ 24; otherwise null.
- `kindId(name: string): string`; `parseKindForm(form, existing: Kind[]): Kind | null` — field `name`
  (1–24 chars trimmed); refused if id empty, `github`/`all`, duplicate id, or 12 kinds exist.
- `SEED_KINDS: Kind[]` (Global Constraints).

- [ ] **Step 1: Failing tests:** `ownerToday(Date.UTC(2026,11,18,20))` = `'2026-12-19'`; `isDay`: `'2026-02-30'`,
  `'2019-12-31'`, tomorrow, `'2026-1-5'` false; hours form: `{ 'h:coding': '2.5', 'h:gaming': '' }` →
  `{ coding: 2.5, gaming: null, … }`; refused `'0.1'`, `'-1'`, `'25'`, `'abc'`, two kinds `'13'`+`'12'`;
  kinds: `'Reading'` → `{id:'reading',name:'Reading'}`, `'Deep Work!'` → id `deep-work`; refused `'GitHub'`,
  `'all'`, `'Coding'` (duplicate), `'!!!'`, a 13th kind.
- [ ] **Step 2: Run** `npx vitest run tests/unit/core/hours`. Expected: FAIL (no module).
- [ ] **Step 3: Implement.** `ownerToday` via `Intl.DateTimeFormat('en-CA', { timeZone })`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(fix-list/10): hours types and form checks`.

### Task 2: Hours store and tables

**Files:** Create `src/core/hours/store.ts`, `src/core/hours/neonStore.ts`, `src/core/hours/schema.ts`,
`scripts/db-sql.ts`. Modify `scripts/db-setup.ts`, `src/ui/lib/analyticsStore.ts` (`hoursStore()`),
`package.json` (`"db:sql": "node scripts/db-sql.ts"`). Test `tests/unit/core/hours/store.test.ts`.

**Interfaces — Produces:**
- `interface HoursStore { kinds(): Promise<Kind[]> /* in order added */; addKind(k: Kind): Promise<void>;
  removeKind(id: string): Promise<void> /* its hours too */; seedKindsOnce(seeds: Kind[]): Promise<void>;
  day(day: string): Promise<DayHours>; setDay(day: string, hours: DayHours): Promise<void> /* null deletes */;
  entries(fromDay: string): Promise<Entry[]> /* by day */ }`.
- `createMemoryHoursStore()`, `createNeonHoursStore(url)`, `createSqlHoursStore(q)`.
- Tables: `hour_kinds (id text pk, name text not null, position serial)`,
  `hour_entries (day date, kind text references hour_kinds on delete cascade, hours numeric(4,2) not null,
  primary key (day, kind))`, `hour_meta (k text pk)`. Days read back with `to_char(day,'YYYY-MM-DD')`;
  hours with `hours::float8`. Seeding in one statement guarded by `hour_meta` (as `profile_meta`).
- `npm run db:sql` prints every table statement (analytics, profiles, hours) for Neon's SQL Editor.

- [ ] **Step 1: Failing tests** (memory store): seed twice → 5 kinds; remove all then seed → 0;
  `setDay` with `{coding: 2, gaming: null}` then `{coding: null, gaming: 1}` → day `{coding: null, gaming: 1, …}`;
  `removeKind('gaming')` drops its entries; `entries('2026-12-01')` excludes earlier days, sorted.
  SQL store: seeding is one statement with `insert into hour_meta … on conflict do nothing`; days read as text.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** tests and `npm run verify`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(fix-list/10): hours store and tables`.

### Task 3: Live activity data for the chart, and the public endpoint

**Files:** Modify `src/core/city/about/pulse/content.ts`, `src/core/city/about/pulse/data.ts`.
Create `src/core/city/about/pulse/activity.ts`, `src/core/hours/payload.ts`, `src/pages/api/activity.ts`.
Test `tests/unit/core/city/pulseActivity.test.ts`, `tests/unit/core/hours/payload.test.ts`.

**Interfaces — Produces:**
- `interface HoursPayload { kinds: Kind[]; days: ({ date: string } & Record<string, number>)[] }`;
  `hoursPayload(store: HoursStore | null, now: number): Promise<HoursPayload>` (last 366 owner days;
  kinds with at least one entry only); `parseHoursPayload(json: unknown): HoursPayload | null` (zod; ids
  as in Task 1).
- `buildActivity(rows: Row[], extra?: HoursPayload): Activity`, where `Activity` holds `categories`,
  `hours`, `rows` (merged by date, extra kinds added as unit `h`, a payload kind never overrides
  `github`), `from`, `to` (later of both), and the existing helpers as methods: `months`, `layDays`,
  `valueOf`, `strengths`, `amount`, `dayText`, `monthNumbers`. The current module exports
  (`CATEGORIES`, `HOURS`, `rows`, `MONTHS`, `layDays`, …) stay, built from `activity.json` alone.
- `GET /api/activity` → `hoursPayload(hoursStore(), Date.now())` as JSON with the Global Constraints
  cache header; any store error → the empty payload with `Cache-Control: no-store`.

- [ ] **Step 1: Failing tests:** static exports unchanged against `activity.json`; with a payload kind
  `coding` (2 days) → categories `[GitHub, Coding]`, no "All hours"; with `coding`+`reading` → "All hours"
  first; a payload day after the GitHub `to` → `to` is that day and `layDays(1).at(-1)` is that day;
  a payload `github` column is ignored; a kind with only zeros absent; `parseHoursPayload` rejects
  HTML string, missing `days`, a kind id `all`; payload: memory store with 2 entries → 1 kind, 2 days,
  removed kinds absent.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** (refactor `data.ts`'s module-level state into `buildActivity`).
- [ ] **Step 4: Run** tests and `npm run verify`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(fix-list/10): live activity data and /api/activity`.

### Task 4: About page uses the live data

**Files:** Create `src/ui/city/about/pulse/useActivity.ts`. Modify `src/ui/city/about/pulse/Pulse.tsx`
(takes `activity: Activity` prop), `src/ui/city/about/AboutPage.tsx` (words, "Updated", Pulse prop from
the hook). Test `tests/e2e/about-hours.spec.ts`.

**Interfaces — Consumes:** `buildActivity`, `parseHoursPayload`. **Produces:** `useActivity(): Activity` —
starts with the static activity, fetches `/api/activity` once per page load, swaps in the merged one on
a valid payload, ignores errors.

- [ ] **Step 1: Failing e2e** (route-mocked `/api/activity`): with `{kinds:[{id:'coding',name:'Coding'}],days:[…]}`
  the chart's picker offers "Coding" and the hours wording shows; with status 500 or `<html>` the page
  shows the GitHub wording and chart, no page error.
- [ ] **Step 2: Run** `npm run build` then `E2E_PROJECTS=chromium,pixel-7 npm run test:e2e -- --reporter=line tests/e2e/about-hours.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** verify, the new spec and the existing about specs. Expected: pass.
- [ ] **Step 5: Commit** `feat(fix-list/10): About chart shows recorded hours live`.

### Task 5: Lab hours page

**Files:** Create `src/core/hours/action.ts`, `src/pages/lab/hours.astro`, `src/pages/lab/hours/action.ts`,
`src/ui/lab/HoursForm.astro`. Modify `src/pages/lab/index.astro` (tile "Hours"). Test
`tests/unit/core/hours/action.test.ts`, `tests/unit/ui/hoursForm.test.ts`, `tests/e2e/lab-hours.spec.ts`.

**Interfaces — Produces:** `handleHoursAction(store, form, now): Promise<{status:303;location:string}|{status:400}>`
with `op` = `save` (field `day`) | `addKind` | `removeKind` (field `id`); back to
`/lab/hours?day=<day>` after save, `/lab/hours#hours-kinds` otherwise.
- `/lab/hours?day=…` (invalid → today): "Hours aren't set up yet." without a store; else `seedKindsOnce`,
  the day form (prefilled, `step="0.25" min="0" max="24"`, blank allowed), the last 14 days with totals
  and edit links, the kinds list with add and remove (remove says its hours go too).
- [ ] **Step 1: Failing tests:** action save/blank-deletes/over-24 refused/future day refused/addKind/
  removeKind/unknown op 400; render shows prefilled value and the day; e2e without DB: redirect when
  signed out, "Hours aren't set up yet." signed in, lab home links, POST → 503.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** (route mirrors `/lab/profiles/action`).
- [ ] **Step 4: Run** verify and the lab e2e specs. Expected: pass.
- [ ] **Step 5: Commit** `feat(fix-list/10): lab hours page`.

### Task 6: Docs

**Files:** `docs/DECISIONS.md` (ADR-077), `docs/DEPLOY.md` §9 (hours tables; `npm run db:sql` for Neon's
SQL Editor when `db:setup` can't reach the database), `docs/FIX-LIST.md` (tick 10), `docs/PROGRESS.md`,
`src/core/hours/README.md`.
- [ ] **Step 1:** Write them. **Step 2:** `npm run verify` → exit 0. **Step 3:** Commit `docs(fix-list/10): hours decision record and setup`.
