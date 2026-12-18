# Lab profiles (fix list 5c): short design

**Status:** approved by the owner, 2026-12-18 ("private only, sounds right, go ahead").

## Intent
The owner is job seeking and wants one private place to see whether their practice and
visibility grow week to week (GitHub, LeetCode, LinkedIn) without opening three sites. Adding
another site later is a form, not code.

## Goals
- A lab page, `/lab/profiles`, behind the existing gate. One card per profile: name and link, the
  current numbers, the change since 7 days ago, a small line over time per number, and when it
  last updated.
- Three ways a profile updates:
  - **GitHub** (automatic, official API, no token): followers, public repos, stars on own repos,
    contributions in the last year (public contribution calendar, as `scripts/fetch-github.mjs`).
  - **LeetCode** (automatic, unofficial GraphQL `https://leetcode.com/graphql`): solved total,
    easy, medium, hard, ranking, contest rating (absent until a contest is taken). Checked on
    2026-12-18 for `hrsin`: answers from a server.
  - **By hand** (any site): the owner names the numbers once (LinkedIn: followers, connections,
    profile views, post impressions) and enters values whenever they like.
- An "Add profile" form: name, link, how it updates, the username (automatic kinds) or the
  number names (by hand). Profiles can be edited and removed.
- A snapshot per automatic profile per UTC day, taken by the existing 03:00 UTC schedule
  (`/api/analytics/rollup` also runs the profile refresh) and by an "Update now" button.
- Seeded profiles: GitHub `hrsin`, LeetCode `hrsin` (https://leetcode.com/u/hrsin/), LinkedIn by
  hand (`https://www.linkedin.com/in/harshvsingh2027`, no numbers until entered).

## Non-goals
- Anything public: the public site, its GitHub chart and `activity.json` stay as they are.
- Stack Overflow, Codeforces, dev.to fetchers (later, as new "how it updates" kinds).
- LinkedIn data-export upload; the job-application log.

## Anti-goals
- A failing feed breaks the page or the daily job. A failure is stored as the profile's last
  error, the card says "Couldn't update: enter it by hand", and the other profiles still update.
- Invented numbers: a missing value is shown as missing, never as 0.

## Constraints
- Same Neon database and `DATABASE_URL` as ADR-075; without it the page says it isn't set up.
- Snapshots are kept forever (a few rows a day).
- Framework-free core in `src/core/profiles/`; fetchers take an injected `fetch` so tests use
  fixtures, never the network.
- Lab forms post to the page with the lab's existing same-origin checks; values are numbers only.

## Approaches
- **Profiles as database rows with a kind (picked):** kinds are code (one small fetcher each),
  profiles are data. Matches "a row, not code".
- Profiles as content JSON in the repo: every new profile is a commit and a deploy. Rejected.
- A generic "fetch this URL and pick a field" kind: fragile and hard to explain. Rejected.

## Left to the builder
Table layout, the sparkline drawing (inline SVG, tokens only), how "change since 7 days ago"
picks its comparison snapshot (the latest one at least 7 days old), and the refresh timeouts.
