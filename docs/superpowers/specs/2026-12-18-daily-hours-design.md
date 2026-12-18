# Daily hours (fix list 10): short design

**Status:** approved by the owner, 2026-12-18 ("Yes, live chart").

## Intent
Visitors to the About page see how the owner actually spends their days (hours per kind), and
the owner keeps an honest record. The owner enters hours in the private lab; the public chart
shows whatever has been recorded, with no deploy.

## Goals
- A lab page, `/lab/hours`, behind the existing gate:
  - a day picker (today by default, owner's time zone `Asia/Kolkata`), with one box per kind
    prefilled with that day's hours; steps of 0.25, 0–24; a blank box means not recorded (it
    removes that entry); a day's total may not pass 24;
  - the last 14 days, each with its total and a link to edit it;
  - the kinds: the five from the chart (Coding, Gaming, YouTube, Socials, Relaxing), and the
    owner can add their own (up to 12 in all) or remove one (its hours go too).
- A public, read-only `GET /api/activity`: hours per day per kind for the last 366 days, and the
  kinds' names. Cached at the edge for 10 minutes, so an entry reaches the site within minutes.
- The About page's activity chart loads `/api/activity` and merges it with the GitHub column it
  already has from `activity.json`. Kinds, "All hours" (two or more kinds), the wording above
  the chart and "Updated <date>" follow the merged data.

## Non-goals
- Changing how GitHub contributions get into `activity.json` (`npm run github` stays).
- Timers, tracking apps, imports, or per-hour detail.

## Anti-goals
- An invented or sample number on the public page (CLAUDE.md §2): only recorded hours show.
- The chart breaking when the database or the request fails: it shows what it has today
  (GitHub only), and the page never waits on the request to render.

## Constraints
- Same Neon database as ADR-075/076 (`DATABASE_URL`); without it the lab page says it isn't set
  up and `/api/activity` answers with no hours.
- Hours stored in two tables (kinds; one row per day per kind). Kept forever.
- Framework-free core; the About page change stays inside the city React app.
- CSP is unchanged (`connect-src 'self'` covers the request).

## Approaches
- **Live (picked):** the public page reads hours from a cached public endpoint. Minutes from
  entry to site, no deploy; costs one small public read-only route.
- Publish by command (`npm run hours` into `activity.json`, then deploy): the public site never
  touches the database, but every update needs a deploy. Rejected by the owner.

## Left to the builder
Table layout, the kind id rule (a slug of the name), the exact shape of `/api/activity`, how the
chart's data helpers become functions of the merged rows (the existing static exports stay for
current callers), and where the window's last day comes from (the later of the GitHub data and
the latest hours entry).
