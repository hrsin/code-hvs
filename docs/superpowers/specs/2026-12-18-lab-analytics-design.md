# Lab analytics: design (fix list 5b)

Date: 2026-12-18. Status: approved in conversation, pending the owner's read of this document. Builder check done.

## Intent

The owner is job hunting. They want to know whether people (recruiters especially) reach the
portfolio, which pages and projects hold their attention, whether they come back, and whether they
get as far as sending an email. The numbers live on a private page in the lab, collected by the
site itself: no third-party analytics service, and no data kept that the site doesn't need.

## Goals

- A private page, `/lab/analytics`, behind the existing lab login, shows:
  - visits, page views and time on page;
  - top pages and projects viewed;
  - where visitors came from (the referring site's name only);
  - device class and country;
  - contact emails sent;
  - load speed by region;
  - returning visitors;
  - a click heatmap per page, at phone or desktop width.
- Returning visitors are exact for people who accept a notice: a random ID kept in their
  browser (the owner chose this over a no-notice design, "option a").
- A small first-visit notice asks "Count my return visits?" with Accept and Decline, equally
  easy. A visitor who declines is still counted (views, time, clicks, load speed) but gets no ID,
  so never counts as returning. The choice is remembered in the browser, and the bar doesn't
  come back. `/privacy` explains everything and lets a visitor change their choice.
- A `/privacy` page, linked from the footer, saying exactly what is collected and for how long.
- A record in `docs/DECISIONS.md`: the brief listed analytics beyond simple page counts as a
  non-goal, and that has changed.

## Retention (owner's rule)

1. Raw events (each page view, leave, click, project open, load timing) are written as they
   happen.
2. Every 7 days a scheduled job summarizes the past week into a **weekly summary**, then
   **deletes that week's raw events right away** (owner's choice). Raw events therefore live
   about 7 days at most.
3. When a calendar month is over, its weekly summaries are combined into one **monthly
   summary**, and those weekly summaries are deleted.
4. The lab shows the current week from raw events (day by day), recent weeks from weekly
   summaries, and older periods month by month.

A summary holds counts only: totals by page, project, country, device and referring site; emails
sent; load-speed figures by region; returning-visitor counts; and clicks as a grid of counts per
page and width class, so the heatmap survives the raw clicks (proposal accepted by the owner).

## Never stored

- IP addresses. The collector may use the IP in memory for rate limiting, as the contact form
  does, and never writes it.
- Names, email addresses, form contents, full referrer URLs (only the host), query strings.
- Anything from visitors whose browser sends Do Not Track or Global Privacy Control: nothing is
  sent at all.
- Obvious bots: they are not counted.

## Non-goals

- Real-time views, alerts, exports, sharing the dashboard with others.
- Session recordings or mouse-movement tracking.
- Tracking inside the lab itself.
- Anything for profiles (5c) or hours (10), beyond leaving the database usable for them.

## Anti-goals (it fails even if it works)

- A notice that nags, hides Decline, or blocks the page.
- Tracking that slows the site or the 3D scene, shifts layout, or breaks with WebGL off.
- Loosening the site's security headers to let an outside script in.
- Storing anything the privacy page doesn't promise, or keeping it longer.

## Constraints

- The CSP allows connections to the site's own origin only (`connect-src 'self'`). The collector
  is a route on the same site, so the CSP doesn't change.
- Layering (CLAUDE.md §3): event shapes, validation, summarizing, the heatmap grid, retention
  dates and the dashboard maths go in framework-free `src/core/analytics/`, with unit tests. The
  routes in `src/pages/` only read the request and call core. The in-browser sender and the notice
  are behaviours or small ui adapters, with tokens for every colour, size and duration.
- Private settings go through `src/core/private/settings.ts` and `src/ui/lib/private.ts`
  (ADR-072): a database URL and a secret for the scheduled job. When the database URL is missing,
  the collector accepts events and drops them quietly. The site never breaks for lack of
  analytics, and the lab page says "not set up".
- New dependency: Neon's driver `@neondatabase/serverless` (record it in DECISIONS.md). No ORM.
- Free plans only: Neon free tier through the Vercel Marketplace; Vercel's scheduled jobs on
  the current plan.
- Every page swap counts. The site swaps pages without full reloads (the city shell and
  transitions), so page views hook the navigation events, not only the first load.
- Reduced motion, keyboard use and screen readers: the notice is a real region with buttons, is
  reachable, and announces itself politely.

## Approaches considered

1. **Own collector + Neon Postgres + a scheduled job.** The site sends events to its own route,
   which validates them and writes them to Postgres. A weekly and monthly job summarizes and
   deletes, and the lab reads the summaries plus the current week. It covers every goal and the
   retention rule, keeps the CSP, and 5c and 10 reuse the database. It is the most code, but
   ordinary, testable code. **Chosen by the owner.**
2. **Upstash Redis counters.** No raw events, just running weekly counts. It is small and cheap,
   but returning visitors and the heatmap are awkward, and 5c and 10 want a table database, so a
   second store would likely follow.
3. **Umami (open-source analytics) on Neon.** Little code, but it has no heatmap and no project or
   email counts, it avoids IDs by design (against option a), it sits outside the lab login, and it
   ignores the retention rule.

## Decided

- **Database:** Neon free Postgres, provisioned by the owner in the Vercel dashboard. Claude
  guides them through it; it sets the connection URL in Vercel. The same URL goes in `.env.local`.
- **Collector:** one POST route on the site, fed by `navigator.sendBeacon` with a `fetch`
  keepalive fallback. Batched and size-capped, schema-validated, rate-limited per client like the
  contact form.
- **Country and region:** from Vercel's request headers (`x-vercel-ip-country`, and the region
  header), on the server.
- **Device:** a class (phone, tablet, desktop) from the viewport and user agent, not the raw
  user-agent string.
- **Emails sent:** counted on the server when `/api/contact` sends successfully, not from the
  browser.
- **Load speed:** from the browser's own performance entries (time to first byte, largest
  paint), per page view.
- **Click positions:** x as a fraction of viewport width, y as a fraction of document height,
  plus the width class, so the grid lines up with the page in the heatmap view.
- **Heatmap view:** the lab shows the chosen page in a frame at the chosen width, with the grid
  drawn over it.
- **Notice copy:** "Count my return visits?", with Accept and Decline; a link to `/privacy`.

## Owner's own visits (owner's answer)

Any browser where the owner has signed into the lab is marked as the owner's (a flag in that
browser's storage, set by the lab), and from then on sends nothing on any page. The lab has a
switch to undo it, and `/privacy` mentions it. Browsers never signed in from are counted as usual.

## Calls made after the builder check (Claude's, for the owner to check)

1. **Trigger:** the scheduled job runs **daily**, which works on the free plan. Each run works
   only if a week or a month has closed since the last run, so missed runs catch up and running
   twice changes nothing. If Vercel's schedule can't be used, opening `/lab/analytics` runs the
   same catch-up.
2. **Deleting raw events:** "right away", as the owner chose. The weekly summary is written and
   that week's raw events are deleted in **one database transaction**, so a failure leaves both
   untouched. Events are dated by the server's clock when they arrive, so nothing can land in a
   week that is already closed.
3. **Summable counts:** every figure in a summary must add up across weeks. "Returning visitors"
   is stored as **visits by returning visitors** (it sums). Distinct people per month are not
   kept, because that would mean keeping IDs past a week. Load speed is stored as **counts per
   speed bucket**, and the lab shows the median and slow share from those buckets, not exact
   percentiles.
4. **Heatmap frame:** the lab frames the real page at the chosen width, with a marker in the URL
   that stops it sending events. Positions line up approximately on animated pages, and the lab
   says so. Clicks on the 3D canvas count like any other click.
5. **Project opens:** a view of `/projects/<slug>`, whether reached from the 3D scene, the
   projects page or a link.
6. **Region:** "load speed by region" means **continent**, with country beside it. No
   state-level or city-level location is stored, so low traffic can't single anyone out.
7. **Abuse limits:** as well as the contact form's per-client limit, each request has a size cap,
   events need a page view first, and a **daily cap on stored events** is checked in the database.
   Past the cap, events are dropped for the rest of the day, and the lab shows that it happened.
   This keeps the free Neon plan safe. A slow first write (a database wake-up) is fine, because
   the browser doesn't wait for the answer.
8. **Navigation:** the notice, the "change my choice" control on `/privacy`, and page-view
   counting all work across the site's page swaps, not only on a full load.

## Left to the builder

- Table layout, indexes and SQL, plus a way to create the tables. A script is fine:
  `npm run db:setup`, idempotent.
- Exact week boundaries (ISO weeks, UTC) and how the job catches up if a run is missed. It must
  be safe to run twice.
- How the scheduled job is triggered and protected on Vercel. Check the current Vercel docs for
  scheduled jobs on this plan, and protect it with a secret.
- Grid size for the heatmap, chart shapes and the lab page layout, within the existing lab look.
- How "time on page" is measured (visible time, sent on leave or page swap).
- Which bots to drop: user-agent patterns, plus events that arrive without a prior page view.
