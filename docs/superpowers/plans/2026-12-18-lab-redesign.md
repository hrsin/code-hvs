# Lab redesign and the 5a/5b/5c gaps: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The lab gets a left-menu shell and a Shortlane-style analytics view, plus:

- **5b analytics:** least-visited pages, the retention rate, time per page, INP/CLS and daily points.
- **5a:** the Google sign-in status is shown in the lab.
- **5c:** three more profile readers.

**Architecture:**

- **Data shaping:** in `src/core/analytics`, `src/core/lab` and `src/core/profiles`. Framework-free and unit-tested.
- **Lab shell:** a new `LabLayout.astro` with `LabNav.astro`, plus a small set of lab components in `src/ui/lab/kit/`. Every lab page moves onto it.
- **Stored summaries:** these gain optional fields. A `readSummary` normalises old rows, so weeks saved before this change still load.

**Tech Stack:** Astro 7, TypeScript strict, Vitest (Astro container tests use `// @vitest-environment node`), Playwright, Neon (`@neondatabase/serverless`). No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-18-lab-redesign-design.md`. The approved mockup is `.superpowers/brainstorm/lab/lab-mockup.html` (git-ignored, local only); copy its look, not its sample numbers.

## Global Constraints

- **Layering:**
  - `src/core/**` imports no Astro or React;
  - CSS uses tokens only: no hard-coded colours, durations, z-indexes or font sizes;
  - the `--lab-*` role layer is defined once, from tokens, in `src/ui/lab/kit/lab.css`.
- **Dark only.** No theme switch, no liquid transition, no fake cursor, autoplay or recorder.
- **Licensing:** no Shortlane source, prompts or assets anywhere in the repo; the build follows the owner's description only.
- **One accent:** `--color-primary`. Display font for headings and figures, with `font-variant-numeric: tabular-nums`.
- **No invented numbers.**
  - Empty or missing data says what is missing.
  - A metric that was not recorded is `null`, never 0.
  - Ranges that start before the new fields existed say "from <date>".
- **Privacy:** no raw IP, no new third-party request from public pages, CSP unchanged.
- **Retention:** only visitors who accepted the notice have an id, and the card says so.
- **Web vitals thresholds (Google):**
  - LCP good ≤ 2500 ms, poor > 4000 ms;
  - INP good ≤ 200 ms, poor > 500 ms;
  - CLS good ≤ 0.1, poor > 0.25.
- **Invited guests** (a session whose scope is not `['/lab']`): the lab shell with no menu and no sign-in details.
- **Accessibility:**
  - the menu is `<nav aria-label="Lab">` and the current link has `aria-current="page"`;
  - every chart has a text equivalent;
  - focus is visible;
  - `prefers-reduced-motion` is respected;
  - WCAG AA contrast.
- **No lost behaviour.** Every lab page keeps its forms, flags panel, embeds, builds links and logout.
- **Files and records:**
  - files under ~250 lines, named exports;
  - `npm run verify` passes before every commit;
  - commit messages `<type>(lab-redesign/task-N): <summary>` ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`;
  - next ADR is **ADR-078**.

## Review Focus

1. **Summaries saved before this change** have no `days`, `pageTime`, `vitals` or `noLcp`. Loading, merging and drawing them must not throw or show NaN. Pinned in Task 1 (`readSummary fills missing fields`).
2. **A leave whose page view fell in the previous week** must still count in the total time, and must not create a `pageTime` entry for `undefined`. Pinned in Task 1.
3. **A range with no data at all:**
   - every card shows its empty state;
   - the retention rate shows "not enough data yet", not 0% and not NaN%;
   - the comparison line is hidden.

   Pinned in Task 4.
4. **An invited guest opening `/lab/projects/<slug>`** must not receive the menu, the Google status or `via` in the HTML. Pinned in Task 6 and in e2e Task 9.
5. **Profile readers given an unknown user**, or answered with an HTML error page, store a short reason and leave the numbers missing rather than throwing out of `refreshProfiles`. Pinned in Task 10.

---

### Task 1: Summary v2 (days, time per page, web vitals, reading old rows)

**Files:**
- Create: `src/core/analytics/vitals.ts`, `src/core/analytics/readSummary.ts`
- Modify: `src/core/analytics/summary.ts`, `src/core/analytics/neonStore.ts` (`weeks()`, `months()`, `closeMonth` read via `readSummary`)
- Test: `tests/unit/core/analytics/summary.test.ts`, `tests/unit/core/analytics/vitals.test.ts`

**Interfaces:**
- Produces, in `vitals.ts`:
  - `type Vital = 'lcp' | 'inp' | 'cls'`;
  - `const VITAL_LIMITS: Record<Vital, readonly [good: number, poor: number]> = { lcp: [2500, 4000], inp: [200, 500], cls: [0.1, 0.25] }`;
  - `type Split = [good: number, needsWork: number, poor: number]`;
  - `function vitalBucket(v: Vital, value: number): 0 | 1 | 2`, where good is `≤ good`, poor is `> poor`;
  - `function addSplit(a: Split | undefined, b: Split | undefined): Split`.
- Produces: `Summary` gains these fields, all required in the type and filled by `readSummary` for old rows:
  - `days: Record<string /* YYYY-MM-DD UTC */, { views: number; visits: number; emails: number }>`
  - `pageTime: Record<string /* path */, [ms: number, leaves: number]>`
  - `vitals: Record<Vital, { regions: Record<string, Split>; pages: Record<string, Split> }>`
  - `noLcp: number`: speed events with no `lcp`.
- Produces:
  - `summarize(events, extras: { emails: number; emailDays: Record<string, number>; dropped: number; returningVisitors: Set<string> })`. `emailDays` is new; Task 2 feeds it.
  - `function readSummary(raw: unknown): Summary` in `readSummary.ts`. It fills every missing field from `emptySummary()` and never throws on a partial object.
- Consumes: the leave event gains `inp?: number` and `cls?: number` (Task 2 adds them to the schema). In this task's tests, build `StoredEvent`s with those fields directly.

- [ ] **Step 1: Write the failing tests**

```ts
// vitals.test.ts
it('buckets each vital at Google thresholds', () => {
  expect([vitalBucket('lcp', 2500), vitalBucket('lcp', 2501), vitalBucket('lcp', 4001)]).toEqual([0, 1, 2]);
  expect([vitalBucket('inp', 200), vitalBucket('inp', 500), vitalBucket('inp', 501)]).toEqual([0, 1, 2]);
  expect([vitalBucket('cls', 0.1), vitalBucket('cls', 0.25), vitalBucket('cls', 0.26)]).toEqual([0, 1, 2]);
});
// summary.test.ts (new cases)
it('counts views, first visits and emails per UTC day', () => {
  // two views on 2026-12-18 (one first), one on 2026-12-19; emailDays {'2026-12-19': 2}
  expect(s.days).toEqual({ '2026-12-18': { views: 2, visits: 1, emails: 0 },
                           '2026-12-19': { views: 1, visits: 0, emails: 2 } });
});
it('adds leave time to the leave\'s page, and skips the page when its view is in an earlier week', () => {
  // view v1 on '/about', leave v1 ms 3000; leave v9 (no view) ms 500
  expect(s.pageTime).toEqual({ '/about': [3000, 1] });
  expect([s.timeMs, s.leaves]).toEqual([3500, 2]);
});
it('splits LCP by region and page, INP/CLS from leaves, and counts speed events without LCP', () => {
  // speed v1 lcp 1800 (Asia, '/'), speed v2 no lcp; leave v1 inp 600 cls 0.05
  expect(s.vitals.lcp.regions.AS).toEqual([1, 0, 0]);
  expect(s.vitals.inp.pages['/']).toEqual([0, 0, 1]);
  expect(s.vitals.cls.pages['/']).toEqual([1, 0, 0]);
  expect(s.noLcp).toBe(1);
});
it('merges days, pageTime and vitals', () => { /* merge two summaries, assert sums */ });
it('readSummary fills missing fields of a summary saved before v2', () => {
  const old = { views: 3, visits: 1, returningVisits: 0, timeMs: 0, leaves: 0, pages: {}, projects: {},
    countries: {}, continents: {}, devices: {}, refs: {}, emails: 0, speed: {}, clicks: {}, dropped: 0 };
  const s = readSummary(old);
  expect(s.days).toEqual({}); expect(s.pageTime).toEqual({}); expect(s.noLcp).toBe(0);
  expect(s.vitals.inp).toEqual({ regions: {}, pages: {} });
  expect(mergeSummaries(s, emptySummary()).views).toBe(3);
});
it('readSummary returns an empty summary for null or junk', () => {
  expect(readSummary(null)).toEqual(emptySummary());
});
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/core/analytics/summary.test.ts tests/unit/core/analytics/vitals.test.ts`. Expected: FAIL (`vitalBucket` and `readSummary` are not defined; `days` is undefined).
- [ ] **Step 3: Implement** `vitals.ts` and `readSummary.ts`, then extend `emptySummary`, `summarize` and `mergeSummaries`.
  - The old `speed` field keeps working as it does now. The load-speed card moves to `vitals.lcp` in Task 4.
  - A page's region for the vitals comes from its view's continent. Use `'??'` when there is none, as `speed` does.
  - Switch `neonStore` reads from `as Summary` to `readSummary(...)`.
- [ ] **Step 4: Run** the same tests. Expected: PASS. Then run `npx vitest run tests/unit/core/analytics`. Expected: PASS. Existing tests may need `emailDays: {}` added to their `extras`.
- [ ] **Step 5: Commit** `feat(lab-redesign/task-1): daily counts, time per page and web vitals in summaries`.

### Task 2: Collector sends INP/CLS per page view; emails per day

**Files:**
- Modify:
  - `src/core/analytics/events.ts`: the leave event gains `inp: ms.optional()` and `cls: z.number().min(0).max(10).optional()`.
  - `src/core/analytics/client.ts`: `Sender.leave(visibleMs: number, vitals?: { inp?: number; cls?: number })`, with CLS rounded to 4 decimals.
  - `src/ui/lib/analytics.ts`: measure per view.
  - `src/core/analytics/store.ts` and `neonStore.ts`: `emailDays(from: number, to: number): Promise<Record<string, number>>`.
  - `src/core/analytics/rollup.ts`: pass `emailDays` to `summarize`.
  - `src/pages/privacy.astro`: the line becomes "Which projects are viewed, how fast pages load, and how quickly they respond."
- Test: `tests/unit/core/analytics/{events,client,store,rollup}.test.ts`

**Interfaces:**
- Consumes: `summarize` extras from Task 1.
- Produces: stored leave events carrying optional `inp` and `cls`.

- [ ] **Step 1: Write the failing tests**
  - **events:** `parseBatch` accepts `{t:'leave',view,ms:1,inp:120,cls:0.03}` and rejects `cls: 11` and `inp: -1`.
  - **client:** `leave(5000, { inp: 180.6, cls: 0.123456 })` pushes `{ t: 'leave', view, ms: 5000, inp: 181, cls: 0.1235 }`. `leave(5000)` has neither key.
  - **store (memory):** after `addEmail` at 2026-12-18T10:00Z and twice at 2026-12-19T01:00Z, `emailDays(from, to)` returns `{ '2026-12-18': 1, '2026-12-19': 2 }`.
  - **rollup:** a closed week's summary has `days[...].emails` from `emailDays`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/core/analytics`. Expected: FAIL on the new cases.
- [ ] **Step 3: Implement.**
  - **Neon `emailDays`:** `select to_char(at at time zone 'UTC','YYYY-MM-DD') d, count(*)::int n from analytics_emails where at >= $1 and at < $2 group by 1`.
  - **Browser, measured per view and reset in `onAddress`:**
    - **INP:** the largest `duration` of `PerformanceObserver({ type: 'event', durationThreshold: 40, buffered: false })` entries that have an `interactionId` since the view began.
    - **CLS:** the sum of `layout-shift` values with `!hadRecentInput` since the view began.
    - Feed both into `leave()`.
    - Wrap the observers in `try`, so browsers without them send no vitals.
    - Record in ADR-078 that this is a simplified per-view INP/CLS, not the full session-window CLS.
- [ ] **Step 4: Run** `npx vitest run tests/unit/core/analytics`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(lab-redesign/task-2): collect INP and CLS per page view, emails per day`.

### Task 3: Coming back, by first week

**Files:**
- Modify: `src/core/analytics/store.ts` and `neonStore.ts`
- Create: `src/core/analytics/retention.ts`
- Test: `tests/unit/core/analytics/store.test.ts`, `tests/unit/core/analytics/retention.test.ts`

**Interfaces:**
- Produces:
  - `Store.cohorts(): Promise<{ weekStart: number; total: number; back: number }[]>`: one row per `first_week`, where `back` counts visitors with `last_seen >= first_week + 7 days`.
  - In `retention.ts`: `type Cohort = { weekStart: number; total: number; back: number }`.
  - In `retention.ts`: `function retention(cohorts: Cohort[], opts: { fromMs: number; lastClosedWeek: number | null }): { rate: number | null; weeks: (Cohort & { rate: number })[] }`.
- **Retention rules:**
  - keep cohorts with `weekStart >= fromMs`, and drop the cohort whose `weekStart === lastClosedWeek`, because it can't have come back yet;
  - the rate is `sum(back) / sum(total)`, or `null` when `sum(total) === 0`;
  - weeks are ordered oldest first.

- [ ] **Step 1: Write the failing tests**
  - **retention:** cohorts W1 `{10, 3}`, W2 `{5, 1}`, W3 (= `lastClosedWeek`) `{8, 0}`. Expect `rate` 4/15 and the weeks to be `[W1, W2]`.
  - **retention:** empty input gives `{ rate: null, weeks: [] }`.
  - **retention:** `fromMs` after W1 leaves only W2.
  - **memory store:** `returningVisitors(W1, ['a','b'])`, then `returningVisitors(W3, ['a'])`. Expect `cohorts()` to equal `[{ weekStart: W1, total: 2, back: 1 }]`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/core/analytics/retention.test.ts tests/unit/core/analytics/store.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Neon:** `select first_week, count(*)::int total, count(*) filter (where last_seen >= first_week + interval '7 days')::int back from analytics_visitors group by first_week order by first_week`.
- [ ] **Step 4: Run** the same tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(lab-redesign/task-3): retention by first week`.

### Task 4: Dashboard v2

**Files:**
- Modify: `src/core/analytics/dashboard.ts`
- Create: `src/core/analytics/dashboardRange.ts` (range windows, daily series, comparison), `src/core/content/publicPages.ts`
- Test: `tests/unit/core/analytics/dashboard.test.ts`, `tests/unit/core/content/publicPages.test.ts`

**Interfaces:**
- Consumes: Task 1's `Summary`, Task 3's `retention`, and `Cohort`.
- Produces:
  - `type Range = '7d' | '30d' | '90d' | 'all'`, with `RANGES` in that order and `RANGE_DAYS = { '7d': 7, '30d': 30, '90d': 90, all: 364 }`. "All" stops at 52 weeks for retention only. Its totals use all months and weeks.
  - `function publicPages(projectSlugs: readonly string[]): string[]`, returning `['/', '/about', '/contact', '/experience', '/privacy', '/projects', '/skills', ...slugs.map(projectHref)]`, sorted.
  - `buildDashboard(input: { now; range; current; weeks; months; cohorts: Cohort[]; lastClosedWeek: number | null; pages: string[] }): Dashboard`, where `Dashboard` becomes:

```ts
{
  totals: { views; visits; emails; avgVisitMs: number | null; avgPageMs: number | null };
  change: { views: number | null; visits: number | null; emails: number | null }; // fraction vs previous window, null unless days cover both
  since: string | null;   // 'YYYY-MM-DD' of the earliest day with daily totals, when the range starts before it
  series: { key: string; label: string; views: number; visits: number }[]; // days where days exist, else weeks; oldest first
  pages: { path: string; views: number; avgMs: number | null }[]; // EVERY public page plus any other viewed page, most viewed first
  retention: { rate: number | null; weeks: { label: string; rate: number; total: number }[] };
  top: { projects; refs; countries; continents; devices }; // unchanged Ranked
  vitals: Record<Vital, { regions: { region: string; split: Split }[]; pages: { path: string; split: Split }[] }>;
  noLcp: number;
  heatmapPages; clicks; dropped; empty;
}
```

- **Range windows:** the window is `[now − RANGE_DAYS·day, now]`.
  - A week is included when `weekStart + 7d > windowStart`.
  - A month is included when its last day `>= windowStart`, or always for `all`.
  - `current` is always included.
- **Averages:**
  - `avgVisitMs` is `timeMs / visits`;
  - `avgPageMs` is `timeMs / leaves`;
  - both are `null` when the divisor is 0.
- **Comparison:** `change.x` is `(cur − prev) / prev` over the daily totals of `[now−N, now]` against `[now−2N, now−N)`. It is `null` when `prev === 0`, or when the earliest day key is after `now − 2N`.
- **Series:** a series point is a day when the window's days all have totals, otherwise a week. The label is `'Thu 4 Dec'` for days and `'Week of 1 Dec'` for weeks (`en-GB`, UTC).
- **Speed card:** the old `speed` field stays in the output until the page stops using it in Task 8. Then remove it, with `SPEED_LABELS` if nothing else uses it.

- [ ] **Step 1: Write the failing tests** (keep the existing ones that still apply; delete those that pinned the top-10-only `pages`)

```ts
it('lists every public page, unvisited ones last with 0 views', () => {
  const d = buildDashboard({ ...base, pages: ['/', '/about', '/privacy'], current: withViews({ '/about': 4, '/': 9 }) });
  expect(d.pages.map((p) => [p.path, p.views])).toEqual([['/', 9], ['/about', 4], ['/privacy', 0]]);
});
it('gives each page its average time, null when no leave was recorded', () => { /* pageTime {'/': [6000, 2]} → avgMs 3000; '/about' → null */ });
it('reports retention from cohorts inside the range, without the newest closed week', () => { /* rate 4/15 */ });
it('shows retention as null and the comparison as null when there is no data', () => {
  const d = buildDashboard({ ...base, cohorts: [] });
  expect(d.retention.rate).toBeNull(); expect(d.change).toEqual({ views: null, visits: null, emails: null });
  expect(d.empty).toBe(true); expect(d.totals.avgVisitMs).toBeNull();
});
it('uses daily points when the window has daily totals, weekly points before that', () => { /* … */ });
it('says since when the range starts before the first daily totals', () => { expect(d.since).toBe('2026-12-19'); });
it('compares with the previous window only when days cover both', () => { /* views 30 vs 20 → 0.5 */ });
it('90d includes a closed month that ends inside the window', () => { /* … */ });
it('orders vitals regions alphabetically and pages by most readings', () => { /* … */ });
```

- [ ] **Step 2: Run** `npx vitest run tests/unit/core/analytics/dashboard.test.ts tests/unit/core/content/publicPages.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `publicPages` and `dashboardRange.ts`, then rework `buildDashboard`. Keep each file under 250 lines.
  - Also update `src/pages/lab/analytics.astro`'s loader, so the page still builds: it passes `cohorts`, `lastClosedWeek` and `publicPages(getPublicProjects(projects).map(p => p.slug))`, and reads `range` from `?range=`, accepting `90d`.
  - Leave the markup alone; Task 8 replaces it.
  - Patch `AnalyticsDashboard.astro` just enough for `astro check` to pass.
- [ ] **Step 4: Run** `npx vitest run tests/unit` and `npx astro check`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(lab-redesign/task-4): dashboard ranges, all pages, retention and vitals`.

### Task 5: Session sign-in method and the lab menu model

**Files:**
- Modify:
  - `src/core/lab/auth.ts`: `SessionClaims` gains `via?: 'password' | 'google'`, and signing and verifying carry it. A token without it still verifies; a token with any other value fails as `malformed`.
  - `src/pages/lab/login.astro` and `src/pages/lab/google/callback.ts`: set `via`.
- Create: `src/core/lab/nav.ts`
- Test: `tests/unit/core/lab/auth.test.ts`, `tests/unit/core/lab/nav.test.ts`

**Interfaces:**
- Produces, in `nav.ts`:

```ts
export interface NavItem { href: string; label: string; icon: NavIcon; current: boolean }
export type NavIcon = 'overview' | 'analytics' | 'profiles' | 'hours' | 'ui' | 'embed' | 'agents' | 'ml';
export const LAB_NAV: readonly { group: 'Tools' | 'Build'; items: readonly Omit<NavItem, 'current'>[] }[];
// Tools: Overview /lab, Analytics /lab/analytics, Profiles /lab/profiles, Hours /lab/hours
// Build: UI lab /lab/ui, Embed template /lab/embed, Agents /lab/agents, ML /lab/ml
export const isOwnerScope = (scope: readonly string[]): boolean; // exactly ['/lab']
export function labNav(pathname: string): { group: string; items: NavItem[] }[];
// current: '/lab' only for exactly /lab (trailing slash ignored); others for the path or below it
export function signInLine(via: 'password' | 'google' | undefined): string | null;
// 'Signed in with password' | 'Signed in with Google' | null
```

- [ ] **Step 1: Write the failing tests**
  - **nav:**
    - `labNav('/lab/analytics')` has exactly one current item, Analytics.
    - `labNav('/lab/')` marks Overview.
    - `labNav('/lab/projects/x')` marks none.
    - `isOwnerScope(['/lab'])` is true; `isOwnerScope(['/lab/projects/x'])` is false.
  - **auth:**
    - a session signed with `via: 'google'` verifies with `via: 'google'`;
    - one signed without `via` verifies with `via` undefined;
    - a hand-built token with `via: 'x'` fails as `malformed`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/core/lab`. Expected: FAIL.
- [ ] **Step 3: Implement.** Password sign-in sets `via: 'password'` and the Google callback sets `via: 'google'`. Invites stay unchanged.
- [ ] **Step 4: Run** `npx vitest run tests/unit/core/lab`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(lab-redesign/task-5): lab menu model and how a session signed in`.

### Task 6: Lab kit and LabLayout

**Files:**
- Create in `src/ui/lab/kit/`:
  - `lab.css`: the `--lab-*` roles from tokens: `--lab-stage`, `--lab-card`, `--lab-card-raised`, `--lab-accent`, `--lab-dot-off`, `--lab-dot-dim`, `--lab-dot-lit`, `--lab-glow`. Take the values from the mockup's `:root`.
  - `LabCard.astro` (`title?`, `actions` slot);
  - `FigureCard.astro` (`label`, `value: string`, `note?: string`, `dots?: number[]`);
  - `DotField.astro` (`values: number[]`, `rows = 7`): one column per value, lit up to the value's share of the max;
  - `DotBar.astro` (`value`, `max`, `dots = 24`, `faint?`);
  - `DotLine.astro` (`points: { label: string; value: number }[]`, `title`): an SVG with the line over a dot grid, plus a visually hidden `<table>` text equivalent;
  - `PillGroup.astro` (`items: { label; href; current }[]`, `label`): links, current marked `aria-current="true"`;
  - `NavIcon.astro`.
- Create:
  - `src/ui/lab/LabLayout.astro` (props `title`, `intro?`; reads `Astro.locals.labSession`);
  - `src/ui/lab/LabNav.astro`;
  - `src/ui/lab/kit/dotline.ts`: the tooltip script, keyboard and pointer, about 60 lines.
- Test: `tests/unit/ui/labKit.test.ts`, `tests/unit/ui/labLayout.test.ts`

**Interfaces:**
- Consumes: Task 5's `labNav`, `isOwnerScope` and `signInLine`. Also `googleReady(privateSettings().google)` from `@core/lab/google` and `@ui/lib/private`.
- Produces:
  - **`LabLayout`:** wraps `BaseLayout` (keeps head, ClientRouter and `LabBehaviors`) with props `title: string; intro?: string; wide?: boolean`. It renders the menu only when `isOwnerScope(session.scope)`.
  - **The menu foot:**
    - "Google sign-in is on" or "Google sign-in is off · keys not set";
    - `signInLine(via)` when it isn't null;
    - the existing logout form, restyled as a pill.
  - **Phones, under 760px:** a top bar with a `<button aria-expanded aria-controls>` "Menu" that toggles the nav. Without JS the nav is shown, stacked above the page.

- [ ] **Step 1: Write the failing tests** (Astro container, `// @vitest-environment node`)
  - **`DotField`:** `values=[0, 5, 10]`, `rows=2` renders 6 dots and 3 lit; the max column is fully lit.
  - **`DotLine`:** renders an `<svg>` with one `<path>`. The table has one row per point.
  - **`FigureCard`:** with `value='–'` and `note='No visits yet'`, it renders both strings.
  - **`LabLayout`, owner session:** renders `nav[aria-label="Lab"]` with `aria-current="page"` on the current link, and "Google sign-in is" text.
  - **`LabLayout`, invite scope `['/lab/projects/x']`:** renders no `nav[aria-label="Lab"]`, no "Google sign-in", and no "Signed in with".
- [ ] **Step 2: Run** `npx vitest run tests/unit/ui/labKit.test.ts tests/unit/ui/labLayout.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the components, following the mockup's look:
  - borderless cards on the stage;
  - pills with `--radius-pill`;
  - an initials tile ("HS", from `src/content` site owner initials, not hard-coded);
  - one soft stage light;
  - dots as SVG circles with fixed viewBoxes and no `preserveAspectRatio="none"`.

  Then confirm `npm run tokens` and the lint "no hard-coded values" rules still pass.
- [ ] **Step 4: Run** the same tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(lab-redesign/task-6): lab kit and layout with the left menu`.

### Task 7: Move every lab page onto LabLayout

**Files:**
- Modify:
  - `src/pages/lab/{index,agents,embed,ml,ui,hours,profiles}.astro` and `src/pages/lab/projects/[slug].astro`;
  - `src/pages/lab/login.astro`: kit cards and pills, without `LabLayout`'s menu (it is not behind the gate); keep its Google button logic;
  - `src/ui/lab/{LabTiles,LabFlags,ProfileForm,ProfileCard*,HoursForm}.astro`: restyle with kit classes. Keep form fields, names and actions byte-for-byte.
- Test: the existing unit and e2e lab tests

**Interfaces:**
- Consumes: Task 6's `LabLayout` and kit.
- **Overview (`/lab`):** keep every existing section: lab projects, tools, AI/agent slots, builds, flags. Tools become `LabCard`s. Drop the tool list's duplicate of the menu only if every link stays reachable from the menu.
- **Hours:** the last 14 days become `DotField`-style columns, one per day, value = total hours. The day form fields become pill inputs and kinds become pills, as in the mockup.

- [ ] **Step 1: Run** `E2E_PROJECTS=chromium,pixel-7 npm run test:e2e -- --reporter=line tests/e2e/lab-*.spec.ts` before changing anything. Expected: PASS. This is the baseline.
- [ ] **Step 2: Move the pages.** After each one, run `npx vitest run tests/unit/ui` and `npx astro check`. Expected: PASS.
- [ ] **Step 3: Update** the e2e selectors that relied on the old shell, for headings and the logout button only. **Add an e2e check** in `tests/e2e/lab-home.spec.ts`:
  - `nav[aria-label="Lab"]` is visible at 1280px;
  - at 360px it is hidden until "Menu" is pressed.
- [ ] **Step 4: Run** the step 1 command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(lab-redesign/task-7): every lab page on the new shell`.

### Task 8: Analytics page, Shortlane-style

**Files:**
- Modify: `src/ui/lab/AnalyticsDashboard.astro` (rewrite onto the kit, splitting into `src/ui/lab/analytics/*.astro` parts to stay under 250 lines), `src/ui/lab/Heatmap.astro` (restyle only), `src/pages/lab/analytics.astro`
- Test: `tests/unit/ui/analyticsDashboard.test.ts`, `tests/e2e/lab-analytics.spec.ts`

**Interfaces:**
- Consumes: Task 4's `Dashboard`.
- **Layout, as mocked up:**
  - **Header:** "Analytics" and a `PillGroup` with 7 days / 30 days / 90 days / All, links `?range=`.
  - **Figure cards:**
    - **Visits:** with the change "+14% on the 30 days before", shown only when `change.visits` isn't null.
    - **Come back:** `rate` as a whole percent. Note: "Visitors who accepted the notice, seen again after their first week." Empty state: "Not enough data yet".
    - **Average visit:** `avgVisitMs`, with the note "Per page: <avgPageMs>".
    - **Emails sent.**
  - **Page views:** `DotLine` over `series`, with a "Daily from <since>" note when `since` is set.
  - **Pages card:** a Most / Least visited `PillGroup` with links `?range=…&pages=least`. Rows are `DotBar`s; 0-view rows are `faint`. Each row shows views and its average time.
  - **"Come back, week by week":** dot columns per cohort week, with percent labels.
  - **Countries, devices, came from, projects:** `DotBar` rows.
  - **"Where clicks land":** the existing heat map with page pills.
  - **"Speed":** for each vital, a good / needs work / poor `DotBar` triplet by region, and a by-page table. Note: "<noLcp> page loads gave no load reading".
- **Wording for every empty state:** "No <thing> yet in this range."

- [ ] **Step 1: Write the failing tests** (Astro container, with a fixture `Dashboard`):
  - zero-view pages render with the faint class;
  - `?pages=least` order is reversed;
  - `retention.rate: null` renders "Not enough data yet";
  - `change.visits: null` renders no "%" comparison;
  - `since: '2026-12-19'` renders "Daily from 19 Dec";
  - the speed card renders "INP" and "CLS" labels and the `noLcp` note.
- [ ] **Step 2: Run** `npx vitest run tests/unit/ui/analyticsDashboard.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Then remove `Dashboard.speed` and `SPEED_LABELS` if nothing else uses them; grep to confirm.
- [ ] **Step 4: Run** `npx vitest run tests/unit` and `E2E_PROJECTS=chromium,pixel-7 npm run test:e2e -- --reporter=line tests/e2e/lab-analytics.spec.ts`, with that spec's assertions updated to the new headings. Expected: PASS.
- [ ] **Step 5: Commit** `feat(lab-redesign/task-8): analytics view with figure cards, dot charts and speed scores`.

### Task 9: Gate and guest checks end to end

**Files:**
- Modify: `tests/e2e/lab-gate.spec.ts`

- [ ] **Step 1: Add an e2e case.** Open the lab with an invite for `/lab/projects/<first lab slug>` using the existing invite helper in `tests/e2e/lab.ts`. On the project page, check that the HTML has no `aria-label="Lab"` nav, no "Google sign-in" and no "Signed in with". Check that `/lab/analytics` still redirects to login.
- [ ] **Step 2: Run** `E2E_PROJECTS=chromium npm run test:e2e -- --reporter=line tests/e2e/lab-gate.spec.ts`. Expected: PASS. If it fails, the fix belongs in Task 6's `LabLayout`; write that failing unit test first.
- [ ] **Step 3: Commit** `test(lab-redesign/task-9): invited guests see no menu or sign-in details`.

### Task 10: Profile readers for Stack Overflow, Codeforces and dev.to

**Files:**
- Create: `src/core/profiles/stackoverflow.ts`, `codeforces.ts` and `devto.ts`.
- Modify:
  - `src/core/profiles/types.ts`: `KINDS` becomes `['github', 'leetcode', 'stackoverflow', 'codeforces', 'devto', 'manual']`, and `KIND_METRICS` gets the entries below.
  - `src/core/profiles/forms.ts`: username rules per kind. Stack Overflow takes digits only, 1–10 of them. The others keep the current rule.
  - `src/ui/lib/profileFetchers.ts`, `src/ui/lab/ProfileForm.astro` (kind options and help text) and `src/core/profiles/README.md`.
- Test: `tests/unit/core/profiles/fetchers.test.ts`, `tests/unit/core/profiles/forms.test.ts`

**Interfaces:**
- Consumes: `getJson`, `num`, `ProfileFetchError` and `Fetch` from `./fetch`.
- Produces: `fetchStackOverflow`, `fetchCodeforces`, `fetchDevto: (username: string, f: Fetch) => Promise<Values>`.
- **Metrics.** All of them are numbers.
  - **stackoverflow:** `['reputation', 'answers', 'questions', 'gold', 'silver', 'bronze']`.
  - **codeforces:** `['rating', 'maxRating', 'contests', 'solved']`. The spec lists "rank", but rank is text (for example "expert") and profile values are numbers only, so it is left out. Ledger this as a ruling.
  - **devto:** `['articles', 'reactions', 'comments']`.
- **Endpoints.** All are official, keyless and server-side.
  - **Stack Overflow:**
    - `https://api.stackexchange.com/2.3/users/{id}?site=stackoverflow` gives `items[0].reputation` and `badge_counts`;
    - `…/users/{id}/answers?site=stackoverflow&filter=total` gives `total`, and `…/questions?…&filter=total` likewise;
    - an empty `items` throws `ProfileFetchError('Stack Overflow: user not found')`.
  - **Codeforces:**
    - `https://codeforces.com/api/user.info?handles={u}` gives `rating` and `maxRating`. An unrated user has no rating, which stays null;
    - `user.rating?handle={u}` gives `contests = result.length`;
    - `user.status?handle={u}&from=1&count=10000` gives `solved`, the unique `contestId+index` count with `verdict === 'OK'`;
    - `status !== 'OK'` throws `ProfileFetchError('Codeforces: ' + comment)`.
  - **dev.to:**
    - `https://dev.to/api/articles?username={u}&per_page=1000` gives `articles = length`, plus the sums of `public_reactions_count` and `comments_count`;
    - a 404 throws `ProfileFetchError('dev.to: user not found')`.

- [ ] **Step 1: Write the failing tests**, with a fake `fetch` returning fixture JSON:
  - each reader maps a normal answer to the metrics above;
  - each "not found" shape throws `ProfileFetchError` with the message above;
  - Codeforces counts a problem solved twice once, and leaves `rating` null for an unrated user;
  - an HTML body (`getJson` fails) rejects with `ProfileFetchError`, and `refreshProfiles` stores the reason;
  - **forms:** `stackoverflow` with username `abc` is refused and with `12345` is accepted; `codeforces` gets the codeforces metrics.
- [ ] **Step 2: Run** `npx vitest run tests/unit/core/profiles`. Expected: FAIL.
- [ ] **Step 3: Implement**, URL-encoding every username.
- [ ] **Step 4: Run** `npx vitest run tests/unit/core/profiles tests/unit/ui`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(lab-redesign/task-10): Stack Overflow, Codeforces and dev.to profile readers`.

### Task 11: Records and the full check

**Files:**
- Modify:
  - `docs/DECISIONS.md`, ADR-078 covering:
    - the lab shell and kit;
    - Shortlane as reference only;
    - summary v2 and `readSummary`;
    - per-view INP/CLS as an approximation;
    - retention rules;
    - `via`;
    - guest shell;
    - the new readers;
    - Speed Insights declined.
  - `docs/FIX-LIST.md`: 5a, 5b and 5c notes;
  - `docs/PROGRESS.md`: one session line;
  - `DEPLOY.md` §9: "Analytics additions count from the deploy date; profiles: add a Stack Overflow profile with your numeric user id".

- [ ] **Step 1: Run** `npm run verify`. Expected: exit 0.
- [ ] **Step 2: Run** `E2E_PROJECTS=chromium,pixel-7 npm run test:e2e -- --reporter=line tests/e2e/lab-*.spec.ts tests/e2e/a11y*.spec.ts`. Expected: PASS.
- [ ] **Step 3: Check it visually.** Run the dev server through the preview tool, sign in with the local test password from `.env.local` (shape check only, never print it), and screenshot `/lab/analytics` and `/lab/hours` at 1280px and 360px. Compare with the mockup.
- [ ] **Step 4: Commit** `docs(lab-redesign/task-11): ADR-078, fix list and deploy notes`.
