# Lab Analytics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The site collects privacy-minded analytics through its own route into Neon Postgres,
summarizes and deletes on the owner's schedule, and shows the results on `/lab/analytics`.

**Architecture:** Framework-free logic lives in `src/core/analytics/`: event validation,
summaries, periods, the rollup, the dashboard model and the browser sender. It talks to storage
only through a `Store` interface, so tests use an in-memory store and production uses a Neon
store. Astro routes (`/api/collect`, `/api/analytics/rollup`) and pages (`/privacy`,
`/lab/analytics`) are thin adapters. A daily Vercel schedule calls the rollup.

**Tech Stack:** Astro 7 on Vercel (`@astrojs/vercel`), TypeScript strict, zod via
`src/core/zod.ts`, Vitest (jsdom), Playwright, `@neondatabase/serverless` (new, the only new
dependency).

**Spec:** `docs/superpowers/specs/2026-12-18-lab-analytics-design.md`

## Global Constraints

- Never store IP addresses, names, emails, form contents, full referrer URLs or query strings.
- Raw events are deleted in the same transaction that writes their weekly summary. A month's
  weekly summaries are deleted in the same transaction that writes its monthly summary.
- Events are dated by the server clock on arrival. Weeks are ISO weeks in UTC (Monday 00:00).
- Every summary figure must sum across weeks. Returning = visits by returning visitors. Load
  speed = counts per bucket. Clicks = grid counts.
- Region means continent, with country beside it. No subdivision or city is stored.
- Nothing is sent when Do Not Track or Global Privacy Control is on, inside the lab
  (`/lab/**`), inside the heatmap frame (`?heatmap=1`), or from a browser marked as the owner's.
- A visitor ID exists only after Accept. Decline still sends events, with no ID.
- Notice copy: "Count my return visits?", with buttons "Accept" and "Decline", plus a link
  "Privacy" to `/privacy`.
- Missing `DATABASE_URL`: the collector answers 204 and drops events, the rollup does nothing,
  and the lab shows "Analytics isn't set up yet."
- CSP unchanged (`connect-src 'self'`). Tokens only for colour, size, duration and z-index.
  `src/core` imports no framework.
- Daily cap on stored events: `ANALYTICS_DAILY_CAP = 20_000`. Batch cap: 50 events and 16 KB.
- Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Run
  `npm run verify` before every commit.

## Review Focus

1. A beacon arriving the moment a week closes, or a rollup run twice at once: no event is both
   summarized and kept, and no week is summarized twice. (Task 4 pins the double run.)
2. A visitor who declines, then accepts on `/privacy`, then declines again: the ID is created on
   Accept and deleted on Decline, and the notice never returns once a choice exists. (Task 5.)
3. A page swap (no full load) from `/` to `/projects/<slug>`: one page view for each page, with
   time on page sent for the page left, and a project view counted. (Task 5 e2e.)
4. A forged batch: oversized, unknown event types, a `view` ID that was never recorded, or a
   bot user agent. All are dropped without a 5xx response, and nothing partial is stored.
   (Task 3.)
5. The lab page with an empty database, only the current week, or only monthly summaries: it
   renders, with zeros or "no data yet", never an error. (Task 7.)

---

## File map

- `src/core/analytics/events.ts`: event schema, batch validation, cleaning (device, continent,
  referrer host, bot check).
- `src/core/analytics/continents.ts`: ISO country to continent map.
- `src/core/analytics/periods.ts`: ISO week and month boundaries in UTC.
- `src/core/analytics/summary.ts`: `Summary` type, `summarize`, `mergeSummaries`, speed
  buckets, heatmap grid.
- `src/core/analytics/store.ts`: `Store` interface plus `createMemoryStore()` (tests and local
  development without a database).
- `src/core/analytics/neonStore.ts`: `createNeonStore(url)` on `@neondatabase/serverless`, and
  `SCHEMA_SQL`.
- `src/core/analytics/collect.ts`: `handleCollect` (the route's logic).
- `src/core/analytics/rollup.ts`: `runRollup`.
- `src/core/analytics/dashboard.ts`: `buildDashboard`.
- `src/core/analytics/client.ts`: browser sender, consent, owner flag.
- `src/core/analytics/README.md`.
- `src/ui/lib/analytics.ts`: Astro adapter, which boots the sender on `astro:page-load`.
- `src/ui/lib/analyticsStore.ts`: `analyticsStore()`, which picks Neon or null from settings.
- `src/ui/components/ConsentBar.astro`, `src/ui/lab/AnalyticsDashboard.astro`,
  `src/ui/lab/Heatmap.astro`.
- `src/pages/api/collect.ts`, `src/pages/api/analytics/rollup.ts`, `src/pages/privacy.astro`,
  `src/pages/lab/analytics.astro`.
- `scripts/db-setup.ts` (`npm run db:setup`).
- Modified: `src/core/private/settings.ts`, `.env.example`, `src/pages/api/contact.ts`,
  `src/ui/layout/BaseLayout.astro`, `src/ui/layout/Footer.astro`, `src/pages/lab/index.astro`
  (a link), `vercel.json` (schedule), `package.json`, `docs/DEPLOY.md`, `docs/DECISIONS.md`,
  `docs/FIX-LIST.md`, `docs/PROGRESS.md`, `scripts/README.md`.

---

### Task 1: Events: schema, cleaning, continents

**Files:**
- Create: `src/core/analytics/events.ts`, `src/core/analytics/continents.ts`
- Test: `tests/unit/core/analytics/events.test.ts`

**Interfaces:**
- Produces:
  - `type ClientEvent` =
    - `{ t: 'view'; view: string; path: string; ref?: string; w: number; h: number; first?: true; visitor?: string }`
    - `| { t: 'leave'; view: string; ms: number }`
    - `| { t: 'click'; view: string; x: number; y: number }`
    - `| { t: 'speed'; view: string; ttfb: number; lcp?: number }`
  - Here `view` is a random ID per page view, `x` is the fraction of viewport width (0..1), `y`
    is the fraction of document height (0..1), `w` and `h` are viewport pixels, `ms` is visible
    time, and `first` marks the first view of a browser-tab session (the start of a visit).
  - `type StoredEvent = ClientEvent & { at: number; country: string | null; continent: string | null; device: 'phone' | 'tablet' | 'desktop'; refHost?: string }`.
  - `parseBatch(body: unknown): ClientEvent[] | null`: returns null when the body is not an
    object with `events: array`, has more than 50 events, or has any invalid event. It is all or
    nothing.
  - `cleanEvent(e: ClientEvent, ctx: { now: number; country: string | null; userAgent: string }): StoredEvent`.
  - `isBot(userAgent: string): boolean`.
  - `deviceClass(width: number, userAgent: string): 'phone' | 'tablet' | 'desktop'`.
  - `continentOf(country: string | null): string | null`, with the codes `AF AN AS EU NA OC SA`.
  - `projectSlug(path: string): string | null`.

- [ ] **Step 1: Write the failing tests** in `events.test.ts`:
  - `parseBatch`: accepts one valid event of each type.
  - Returns null for: more than 50 events; an unknown `t`; `x` equal to 1.2; a `path` without a
    leading `/`; a `path` containing `?`; a `view` longer than 64 characters; a missing `view`.
    The body as a string also gives null.
  - `cleanEvent` on a view with `ref: 'https://www.linkedin.com/feed/?x=1'` gives
    `refHost: 'linkedin.com'` (`www.` stripped) and no `ref` field. A `ref` pointing at the
    site's own host is dropped.
  - `cleanEvent` takes `country: 'IN'` to `continent: 'AS'`, and `country: null` to
    `continent: null`. `at` equals `ctx.now`.
  - `isBot('Mozilla/5.0 (compatible; Googlebot/2.1)')` is true, `isBot('HeadlessChrome')` is
    true, an ordinary Chrome UA is false, and `''` is true.
  - `deviceClass(390, iPhoneUA)` is `'phone'`, `deviceClass(820, iPadUA)` is `'tablet'`, and
    `deviceClass(1440, windowsUA)` is `'desktop'`.
  - `projectSlug('/projects/daq-board')` is `'daq-board'`; `projectSlug('/projects')` and
    `projectSlug('/projects/a/b')` are null.

- [ ] **Step 2: Run** `npx vitest run tests/unit/core/analytics/events.test.ts`. Expected: FAIL
  (module not found).
- [ ] **Step 3: Implement** both files with zod from `@core/zod`. `refHost` keeps only the
  hostname, lowercased. The bot check is a case-insensitive pattern list:
  `bot|crawl|spider|slurp|headless|lighthouse|preview|curl|wget|python|axios|node-fetch`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(fix-list/5b): analytics event schema and cleaning`.

### Task 2: Periods and summaries

**Files:**
- Create: `src/core/analytics/periods.ts`, `src/core/analytics/summary.ts`
- Test: `tests/unit/core/analytics/periods.test.ts`, `tests/unit/core/analytics/summary.test.ts`

**Interfaces:**
- Consumes: `StoredEvent`, `projectSlug` (Task 1).
- Produces:
  - `weekStart(ms: number): number` (Monday 00:00 UTC), `weekEnd(ms) = weekStart + 7 days`.
  - `monthStart(ms)`, `monthEnd(ms)`.
  - `weekKey(ms): string`, for example `'2026-W51'`. `monthKey(ms): string`, for example
    `'2026-12'`.
  - The weeks that belong to a month: a week belongs to the month of its **Thursday** (ISO
    rule), `weekMonth(weekStartMs): string`.
  - `SPEED_BUCKETS_MS = [200, 500, 1000, 2500, 4000]`. A value goes in the first bucket it is at
    or below. Past 4000 is bucket index 5.
  - `GRID = { cols: 20, rows: 50 }`. A cell is `min(cols-1, floor(x*cols))`,
    `min(rows-1, floor(y*rows))`.
  - `type Summary = { views: number; visits: number; returningVisits: number; timeMs: number; leaves: number; pages: Record<string, number>; projects: Record<string, number>; countries: Record<string, number>; continents: Record<string, number>; devices: Record<string, number>; refs: Record<string, number>; emails: number; speed: Record<string /* continent or '??' */, number[] /* 6 counts */>; clicks: Record<string /* path|device */, Record<string /* "c,r" */, number>>; dropped: number }`.
  - `summarize(events: StoredEvent[], extras: { emails: number; dropped: number; returningVisitors: Set<string> }): Summary`.
    - `visits`: the number of `view` events with `first: true`.
    - `returningVisits`: visits (`first: true` views) whose `visitor` is in
      `extras.returningVisitors`, meaning seen in
      an earlier week. That set is computed by the store from the current week's IDs against an
      `analytics_visitors` table holding `first_seen_week` per hashed ID. Hash the visitor ID
      with SHA-256 before storing; the raw ID never leaves the events table.
  - `mergeSummaries(a: Summary, b: Summary): Summary`: adds every count and every map key.
  - `emptySummary(): Summary`.

- [ ] **Step 1: Write the failing tests:**
  - `weekStart(Date.UTC(2026,11,20,23,59))` (a Sunday) equals `Date.UTC(2026,11,14)`.
  - `weekKey` of 2026-12-31 is `'2026-W53'`. `weekMonth(weekStart(Date.UTC(2026,11,31)))` is
    `'2026-12'`. The week of 2027-01-01 belongs to `'2026-12'` (its Thursday is Dec 31).
  - `summarize` of 3 views (2 on `/`, 1 on `/projects/daq-board`; only the first has
    `first: true`, giving `visits: 1`), 1 leave of 4000 ms, 2 clicks
    at (0.01, 0.01) and (0.99, 0.999) on `/` as a phone, and speeds of 150 ms and 5000 ms in EU
    gives:
    - `views: 3`, `projects: { 'daq-board': 1 }`, `timeMs: 4000`;
    - `speed.EU` equal to `[1,0,0,0,0,1]`;
    - `clicks['/|phone']` equal to `{ '0,0': 1, '19,49': 1 }`.
  - `mergeSummaries(s, s)` doubles every number and keeps every key. Merging with
    `emptySummary()` returns an equal object.
  - Stored-key privacy: `JSON.stringify(summarize(...))` doesn't contain any `visitor` value or
    `view` ID.
- [ ] **Step 2: Run** `npx vitest run tests/unit/core/analytics`. Expected: FAIL.
- [ ] **Step 3: Implement** both files. Pure functions with no Date at module level.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(fix-list/5b): weekly summaries, buckets and the heatmap grid`.

### Task 3: Store, Neon, collector route, email count, settings

**Files:**
- Create: `src/core/analytics/store.ts`, `src/core/analytics/neonStore.ts`,
  `src/core/analytics/collect.ts`, `src/ui/lib/analyticsStore.ts`, `src/pages/api/collect.ts`,
  `scripts/db-setup.ts`
- Modify: `src/core/private/settings.ts` (+ its test), `.env.example`,
  `src/pages/api/contact.ts`, `package.json` (dependency + `"db:setup": "node scripts/db-setup.ts"`),
  `scripts/README.md`, `docs/DECISIONS.md` (dependency line in ADR-075, written fully in
  Task 8)
- Test: `tests/unit/core/analytics/collect.test.ts`, `tests/unit/core/analytics/store.test.ts`

**Interfaces:**
- Consumes: Tasks 1 and 2.
- Produces:
  - `interface Store`:
    - `insertEvents(events: StoredEvent[]): Promise<void>`: all or nothing.
    - `hasView(view: string): Promise<boolean>`.
    - `countToday(now: number): Promise<number>`.
    - `addEmail(now: number): Promise<void>`.
    - `addDropped(now: number, n: number): Promise<void>`.
    - `rawEvents(from: number, to: number): Promise<StoredEvent[]>`.
    - `emails(from: number, to: number): Promise<number>`.
    - `dropped(from: number, to: number): Promise<number>`.
    - `returningVisitors(weekStartMs: number, visitorIds: string[]): Promise<Set<string>>`:
      returns the IDs first seen before this week, and records new ones.
    - `closeWeek(weekStartMs: number, summary: Summary): Promise<boolean>`: in one transaction,
      inserts `analytics_weeks(week_start, month_key, summary jsonb)` and deletes raw events,
      emails and dropped counts in `[weekStart, weekEnd)`. Returns false without changes if the
      week already exists (unique `week_start`).
    - `closeMonth(monthKey: string): Promise<boolean>`: in one transaction, merges that month's
      weekly rows into `analytics_months(month_key unique, summary jsonb)` and deletes them.
      Returns false if the month exists or has no weeks.
    - `weeks(): Promise<{ weekStart: number; summary: Summary }[]>`.
    - `months(): Promise<{ monthKey: string; summary: Summary }[]>`.
    - `lastClosedWeek(): Promise<number | null>`.
  - `createMemoryStore(): Store` and `createNeonStore(url: string): Store`.
  - `SCHEMA_SQL: string`, idempotent (`create table if not exists`). It creates:
    - `analytics_events` (`at` timestamptz, indexed; `view`, `kind`, `data` jsonb);
    - `analytics_emails(at)`, `analytics_dropped(at, n)`;
    - `analytics_visitors(id_hash primary key, first_week)`;
    - `analytics_weeks`, `analytics_months`.
  - `handleCollect(input: { body: unknown; bytes: number; ip: string; userAgent: string; country: string | null }, deps: { store: Store | null; limiter: RateLimiter; now: number; cap?: number }): Promise<{ status: 204 | 400 | 413 | 429 }>`.
    - Order: no store → 204. Bot → 204 with nothing stored. Bytes over 16384 → 413. Limiter
      (`ANALYTICS_RATE_LIMIT = { limit: 60, windowMs: 60_000 }`) denies → 429. `parseBatch`
      null → 400.
    - Every non-`view` event's `view` must be in the same batch or `store.hasView`, or the whole
      batch → 400.
    - If `countToday` + the batch would pass the cap → `addDropped` and 204.
    - Otherwise `insertEvents` and 204.
  - Settings: `DATABASE_URL: 'analytics'` and `CRON_SECRET: 'analytics'` in `PRIVATE_SETTINGS`
    (optional, never required by the env schema). `PrivateSettings.analytics = { databaseUrl, cronSecret }`.
  - `analyticsStore(): Store | null`: Neon when `databaseUrl` is set, otherwise null.

- [ ] **Step 1: Write the failing tests:**
  - `collect.test.ts`, against `createMemoryStore()`:
    - a valid batch → 204, and the events are stored with country and continent;
    - store null → 204;
    - bot UA → 204 with 0 stored;
    - 20000 bytes → 413;
    - the 61st request in a minute from one IP → 429;
    - a malformed body → 400 with 0 stored;
    - a click whose `view` is unknown → 400 with 0 stored;
    - a click whose view was stored by an earlier batch → 204;
    - with `cap: 3` and 3 stored today, the next batch → 204, 3 stored, `dropped` counts 1
      batch's events;
    - stored events contain no `ip` and no `userAgent` (check `JSON.stringify`).
  - `store.test.ts`, the memory store:
    - `closeWeek` twice → true, then false, and raw events in the week are gone after the first;
    - events after `weekEnd` stay;
    - `closeMonth` merges 2 weeks (views add up) and removes them;
    - `returningVisitors` returns an ID only when it was first seen in an earlier week.
  - `settings.test.ts`: `npm run private` lists `DATABASE_URL` and `CRON_SECRET` as optional
    (follow the existing test style).
- [ ] **Step 2: Run** `npx vitest run tests/unit/core/analytics tests/unit/core/private`.
  Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Install `npm i @neondatabase/serverless` and add the dependency line to DECISIONS.md.
  - The Neon store uses the driver's `transaction` for `closeWeek` and `closeMonth`, and
    `on conflict do nothing` to detect "already closed".
  - The route reads `x-vercel-ip-country`, `content-length` (or the body length), `user-agent`
    and `clientAddress`. It reads the body as text (a beacon may send `text/plain`), then calls
    `JSON.parse` inside try. It responds with `Cache-Control: no-store`.
  - The contact route calls `analyticsStore()?.addEmail(Date.now())` after a successful send,
    caught so it never fails the reply.
  - `scripts/db-setup.ts` reads `.env.local` with the existing `readPrivateFile`, runs
    `SCHEMA_SQL`, and prints `analytics tables ready` without printing the URL.
- [ ] **Step 4: Run** the same tests (PASS), then `npm run verify` (exit 0).
- [ ] **Step 5: Commit** `feat(fix-list/5b): event collector, Neon store and email count`.

### Task 4: Rollup job and schedule

**Files:**
- Create: `src/core/analytics/rollup.ts`, `src/pages/api/analytics/rollup.ts`
- Modify: `vercel.json`
- Test: `tests/unit/core/analytics/rollup.test.ts`

**Interfaces:**
- Consumes: `Store`, `summarize`, periods.
- Produces: `runRollup(store: Store, now: number): Promise<{ weeks: string[]; months: string[] }>`.
  - Closes every week whose `weekEnd <= now` and that has raw events, emails or drops, oldest
    first. It builds each summary from `rawEvents`, `emails`, `dropped` and `returningVisitors`.
  - Then it closes every month whose `monthEnd <= now` and whose closed weeks all belong to it.
    A month's last week may end in the next month (Thursday rule): close the month only once
    `weekEnd` of the week containing `monthEnd - 1` has passed.
  - Route: `GET /api/analytics/rollup`. It answers 401 unless
    `Authorization: Bearer <CRON_SECRET>` matches (constant-time compare from
    `@core/lab/auth`'s `timingSafeEqual`). It answers 204 if there is no store, otherwise 200
    with the result JSON. Before choosing the trigger, check the current Vercel docs for
    `schedules` in `vercel.json` and how they authenticate. If they send `CRON_SECRET` as above,
    use that. Otherwise record a ruling and match what Vercel sends.
  - `vercel.json`: a daily schedule at 03:00 UTC calling `/api/analytics/rollup`.

- [ ] **Step 1: Write the failing tests** (memory store):
  - events in weeks W1 and W2 and the current week; `runRollup` at a time inside the current
    week → `weeks` has W1 and W2, raw events of the current week remain, and W1 and W2 raw
    events are gone;
  - a second `runRollup` at the same time → `{ weeks: [], months: [] }`;
  - two `runRollup` calls started together (`Promise.all`) → each week appears in exactly one
    result;
  - at a time after December's last ISO week ends → `months: ['2026-12']`, and `weeks()` has no
    December weeks;
  - a store whose `closeWeek` throws → the error propagates, and the raw events are still there.
- [ ] **Step 2: Run** `npx vitest run tests/unit/core/analytics/rollup.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `runRollup` and the route, and edit `vercel.json`.
- [ ] **Step 4: Run** the same tests (PASS), then `npm run verify` (exit 0, and the security
  header check still passes).
- [ ] **Step 5: Commit** `feat(fix-list/5b): weekly and monthly rollup on a daily schedule`.

### Task 5: Browser sender and consent notice

**Files:**
- Create: `src/core/analytics/client.ts`, `src/ui/lib/analytics.ts`,
  `src/ui/components/ConsentBar.astro`
- Modify: `src/ui/layout/BaseLayout.astro` (render `ConsentBar` unless the path starts with
  `/lab`, and boot the adapter from the existing client script)
- Test: `tests/unit/core/analytics/client.test.ts`, `tests/e2e/analytics.spec.ts`

**Interfaces:**
- Consumes: `ClientEvent` (Task 1). The endpoint is `/api/collect`.
- Produces:
  - Storage keys:
    - `CONSENT_KEY = 'hvs-analytics-consent'` (`'yes' | 'no'`);
    - `VISITOR_KEY = 'hvs-visitor'`;
    - `OWNER_KEY = 'hvs-owner'` (`'1'` = the owner's browser, `'off'` = the owner chose to be
      counted).
  - `shouldTrack(env: { path: string; search: string; dnt: boolean; gpc: boolean; storage: Storage }): boolean`:
    false for `/lab` paths, `heatmap=1` in search, DNT, GPC, or `OWNER_KEY === '1'`.
  - `setConsent(storage: Storage, yes: boolean, makeId: () => string): void`: yes stores the
    consent and a new ID (if none); no stores the consent and removes the ID.
  - `createSender(deps: { send: (body: string) => void; storage: Storage; now: () => number; makeId: () => string }): { pageView(path: string, ref: string, w: number, h: number): void; click(x: number, y: number): void; speed(ttfb: number, lcp?: number): void; leave(visibleMs: number): void; flush(): void }`.
    - It queues events and flushes at 20 events, on `leave`, or when called.
    - `pageView` starts a new `view` ID, attaches `visitor` only when consent is `'yes'`, and sets
      `first: true` when `sessionStorage['hvs-session']` is unset (then sets it).
  - The adapter (`src/ui/lib/analytics.ts`):
    - boots on `astro:page-load` (a page view each time);
    - sends `leave` with visible time on `astro:before-preparation`, `pagehide`, and
      `visibilitychange` to hidden (counting only visible time);
    - records clicks on `document` in capture phase as `clientX/innerWidth` and
      `(scrollY+clientY)/scrollHeight`;
    - sends speed from `PerformanceNavigationTiming.responseStart` and a
      `largest-contentful-paint` observer on full loads only;
    - sends via `navigator.sendBeacon('/api/collect', body)`, falling back to `fetch` with
      `keepalive`.
  - `ConsentBar.astro`:
    - a `role="region"` with `aria-label="Analytics choice"`, fixed to the bottom, not covering
      the main content's focus order, shown only when `CONSENT_KEY` is unset and tracking is
      allowed;
    - copy exactly "Count my return visits?" with buttons "Accept" and "Decline" (the existing
      `Button` primitive, same variant for both) and the link "Privacy";
    - persisted across swaps (`transition:persist`), hidden after a choice, no layout shift
      (overlay, not in flow), and respects reduced motion.

- [ ] **Step 1: Write the failing tests:**
  - `client.test.ts` (jsdom `localStorage`):
    - `shouldTrack` is false for `/lab/analytics`, for `?heatmap=1`, with DNT, with GPC, and
      with the owner flag `'1'`; true with the owner flag `'off'`;
    - `setConsent(true)`, then `setConsent(false)` → no `VISITOR_KEY`; `setConsent(true)` twice
      keeps the same ID;
    - the sender with consent `'no'` → the view has no `visitor`; with `'yes'` → it has the ID;
    - the first `pageView` in a session has `first: true`, and the second has no `first`;
    - 20 clicks trigger one `send`;
    - `leave` sends what's queued, with `ms`.
  - `tests/e2e/analytics.spec.ts` (intercept `/api/collect` with `page.route`, recording
    bodies):
    - first visit to `/` shows the region "Analytics choice";
    - Decline hides it, it stays hidden after reload and after a page swap to `/projects`, and
      the collected views have no `visitor`;
    - Accept → views carry a `visitor`;
    - a page swap from `/` to `/projects/<first slug>` records two `view` events and a `leave`
      for `/`;
    - with `extraHTTPHeaders: { DNT: '1' }`, or with `navigator.globalPrivacyControl` set
      through an init script, nothing is posted and no notice shows;
    - `/lab/login` posts nothing.
- [ ] **Step 2: Run** `npx vitest run tests/unit/core/analytics/client.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the three files and the layout change.
- [ ] **Step 4: Run** the unit tests (PASS), `npm run verify` (exit 0), then
  `E2E_PROJECTS=chromium,pixel-7 npm run test:e2e -- --reporter=line tests/e2e/analytics.spec.ts tests/e2e/shell.spec.ts tests/e2e/a11y.spec.ts`.
  Expected: all pass.
- [ ] **Step 5: Commit** `feat(fix-list/5b): analytics sender and the return-visits notice`.

### Task 6: Privacy page and footer link

**Files:**
- Create: `src/pages/privacy.astro`
- Modify: `src/ui/layout/Footer.astro`, `tests/e2e/routes.ts` (add the route), the sitemap
  config if routes are listed there
- Test: `tests/e2e/analytics.spec.ts` (extend)

**Interfaces:**
- Consumes: `setConsent`, keys (Task 5).
- Produces: `/privacy`, a plain page in the site's normal layout. It states:
  - what is collected (page views, time on page, clicks as positions, project views, load
    speed, device class, country and continent, the referring site's name, emails sent counted
    on the server);
  - what is never stored (IP addresses, names, form contents, full links);
  - the return-visit ID (only after Accept, kept in the browser);
  - Do Not Track and Global Privacy Control are honoured;
  - retention: raw events deleted when summarized each week; weekly summaries combined monthly;
  - the owner's own browsers are not counted.

  It also has a control "Your choice: Counting return visits / Not counting return visits",
  with a button to switch, working after page swaps. The footer gains a "Privacy" link.

- [ ] **Step 1: Write the failing e2e:**
  - the footer on `/` has a link "Privacy" to `/privacy`;
  - on `/privacy`, after Decline the control says "Not counting return visits"; clicking switch
    → "Counting return visits", and `hvs-visitor` now exists in `localStorage`;
  - reached by a page swap from `/`, the control still works;
  - `/privacy` returns 200 in the routes smoke test.
- [ ] **Step 2: Run** the analytics spec. Expected: FAIL.
- [ ] **Step 3: Implement.** The copy is plain, short and accurate to the Global Constraints.
- [ ] **Step 4: Run** `npm run verify`, then the e2e command from Task 5 plus
  `tests/e2e/smoke.spec.ts tests/e2e/seo.spec.ts`. Expected: pass.
- [ ] **Step 5: Commit** `feat(fix-list/5b): privacy page`.

### Task 7: Lab dashboard, heatmap and owner switch

**Files:**
- Create: `src/core/analytics/dashboard.ts`, `src/ui/lab/AnalyticsDashboard.astro`,
  `src/ui/lab/Heatmap.astro`, `src/pages/lab/analytics.astro`
- Modify: `src/pages/lab/index.astro` (a link to the new page), any lab layout script so that
  every lab page sets `OWNER_KEY = '1'` unless it is `'off'`
- Test: `tests/unit/core/analytics/dashboard.test.ts`, `tests/e2e/lab-analytics.spec.ts`

**Interfaces:**
- Consumes: `Store`, `summarize`, `mergeSummaries`, `runRollup`, `GRID`, `SPEED_BUCKETS_MS`,
  `OWNER_KEY`.
- Produces:
  - `type Range = '7d' | '30d' | 'all'`.
  - `buildDashboard(input: { now: number; range: Range; current: Summary; weeks: { weekStart: number; summary: Summary }[]; months: { monthKey: string; summary: Summary }[] }): Dashboard`.
    - `current` is the summary of this week's raw events.
    - `Dashboard = { totals: { views; visits; returningVisits; avgTimeMs; emails }; top: { pages; projects; refs; countries; continents; devices: [key, count][] (10 max, sorted desc, ties by key) }; speed: { continent; medianBucketLabel; slowShare }[]; series: { label; views }[]; heatmapPages: string[]; dropped: number; empty: boolean }`.
    - `7d` = current plus the latest closed week. `30d` = current plus up to 4 latest weeks.
      `all` = everything.
    - `series` has one point per week (or per month for months).
    - `medianBucketLabel` is from the buckets, for example `'≤ 1 s'` or `'> 4 s'`.
      `slowShare` is the share above 2.5 s.
  - `heatmapCells(summary: Summary, path: string, device: string): { c: number; r: number; n: number }[]`.
  - The page `/lab/analytics`:
    - with no store: the heading plus "Analytics isn't set up yet." and a pointer to
      `docs/DEPLOY.md`;
    - otherwise it runs `runRollup` first (catch-up), then builds the dashboard;
    - range links `?range=7d|30d|all`;
    - token-styled cards and tables, with bars as CSS widths (no chart library);
    - `Heatmap.astro`: a page select and a "Phone / Desktop" toggle; an `iframe` of
      `<path>?heatmap=1` at 390 or 1280 px wide, scaled to fit; a positioned overlay of the
      cells, opacity by count; a note "Dots are approximate on animated pages.";
    - a switch "Count my visits from this browser", which sets `OWNER_KEY` to `'off'` or `'1'`;
    - a line "N events dropped by the daily cap" when `dropped > 0`.
  - The heatmap frame also disables the consent bar (`shouldTrack` false hides it).

- [ ] **Step 1: Write the failing tests:**
  - `dashboard.test.ts`:
    - empty inputs → `empty: true`, all totals 0;
    - `'30d'` with 6 weeks → uses current + 4;
    - `'all'` with 2 months and 1 week sums them;
    - `top.pages` is sorted with ties by key;
    - speed `[0,0,3,0,0,1]` → median label `'≤ 1 s'`, `slowShare` 0.25;
    - `avgTimeMs` = `timeMs / leaves` (0 when leaves is 0).
  - `lab-analytics.spec.ts`, with the e2e server running without `DATABASE_URL`:
    - signed in (existing lab session helper), `/lab/analytics` shows "Analytics isn't set up
      yet." with status 200;
    - signed out → redirect to the login page;
    - visiting any lab page sets `localStorage['hvs-owner']` to `'1'`, and afterwards `/` posts
      nothing to `/api/collect`;
    - the lab home links to `/lab/analytics`.
- [ ] **Step 2: Run** the unit test. Expected: FAIL.
- [ ] **Step 3: Implement.** Dashboard rendering with populated data is covered by a unit test
  of `buildDashboard`. Also add a story-style render check: `tests/unit/ui` renders
  `AnalyticsDashboard` with a fixture dashboard through the container API if the repo already
  does so elsewhere; otherwise skip it and record a ruling.
- [ ] **Step 4: Run** `npm run verify`, then
  `E2E_PROJECTS=chromium,pixel-7 npm run test:e2e -- --reporter=line tests/e2e/lab-*.spec.ts tests/e2e/analytics.spec.ts`.
  Expected: pass.
- [ ] **Step 5: Commit** `feat(fix-list/5b): lab analytics page and heatmap`.

### Task 8: Docs and the owner's Neon steps

**Files:**
- Modify: `docs/DEPLOY.md`, `docs/DECISIONS.md` (ADR-075 in full), `docs/FIX-LIST.md` (tick 5b),
  `docs/PROGRESS.md`, `.env.example`
- Create: `src/core/analytics/README.md`

- [ ] **Step 1:** In `docs/DEPLOY.md`:
  - section 2's table gains `DATABASE_URL` and `CRON_SECRET`;
  - a new section "9. Analytics database (Neon)" gives click-by-click steps:
    - Vercel dashboard → project → Storage → Create database → Neon → the Free plan;
    - connect it to Production and Preview, which sets `DATABASE_URL`;
    - add `CRON_SECRET`, made with `node -e "console.log(crypto.randomBytes(32).toString('hex'))"`;
    - copy both into `.env.local`, run `npm run db:setup` once, then redeploy;
    - check that `/lab/analytics` shows zeros, not "not set up".
- [ ] **Step 2:** ADR-075:
  - the decision, with a pointer to the spec;
  - the change from the brief's non-goal;
  - the retention rule;
  - the privacy rules;
  - the alternatives (Redis counters, Umami);
  - the new dependency.

  Then tick 5b in FIX-LIST, add the PROGRESS log line and next step (5c), and add the core
  README rows for each file.
- [ ] **Step 3:** Run `npm run private` (it lists both names as optional) and `npm run verify`
  (exit 0).
- [ ] **Step 4: Commit** `docs(fix-list/5b): analytics setup steps and decision record`.
