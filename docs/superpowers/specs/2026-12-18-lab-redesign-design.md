# Lab redesign and the 5a/5b/5c gaps: design

Status: approved by the owner on 2026-12-18 (plan: "Looks right"; mockup: "the UI is fine"; speed scores: "Yes, own collector").
Mockup (not committed, git-ignored): `.superpowers/brainstorm/lab/lab-mockup.html`.

## Intent

The private lab (`/lab/**`) works but looks plain: tiles and tables in the public site's older page shell. The owner now
opens it often (analytics, profiles, hours) and wants it to feel like a finished dashboard. The reference is the
Shortlane "Dots" dashboard: a left-hand menu and a figure-led analytics view. At the same time, close what the
original fix list asked for and the lab still lacks:

- **5a:** Google sign-in works only once its keys are set in Vercel. Nothing in the lab says whether it is on.
- **5b:** no least-visited pages, no retention rate, only one time figure. Also, per the owner's choice, add the
  remaining Core Web Vitals (INP, CLS) to the site's own collector instead of `@vercel/speed-insights`.
- **5c:** "every" coding and social benchmark: add automatic readers for more sites.

## Goals

1. **One lab shell** for every page behind the gate:
   - a left menu with two groups. **Tools:** Overview (`/lab`), Analytics, Profiles, Hours. **Build:** UI lab, Embed
     template, Agents, ML.
   - the current page lit as a soft accent pill;
   - at the menu's foot: Google sign-in on/off, how the owner signed in, and Log out;
   - on narrow screens (under 760px) the menu folds into a top bar with a Menu button that opens it.
   - The login page gets the same cards and pills without the menu.
2. **Shortlane-style visual language**, original and built from the site's tokens:
   - **Look:** dark board only; borderless cards on the stage; pill buttons and segmented pill groups; initials in a
     rounded tile; one soft light on the stage.
   - **Figures:** figure cards with a small field of lit dots; charts drawn as one accent line over a field of dots;
     bars made of dots.
   - **Accent:** one only, `--color-primary`, used by the lines, lit dots, active states and the tooltip marker.
   - **Type:** headings and figures in the display font, with tabular numerals.
3. **Analytics page** as mocked up:
   - **Range pills:** 7 days / 30 days / 90 days / All.
   - **Figure cards:** Visits; Come back (share of first-time visitors seen again in a later week); Average visit (with the average time on a page); Emails sent.
   - **Views over time:** a line over dots, with a tooltip on pointer and keyboard.
   - **Pages:** Most / Least visited. Every public page is listed, including pages with no views, which are dimmed.
   - **Come back, week by week:** for each weekly group of first-time visitors, the share seen again after that week.
   - **Also:** countries, devices, came from, projects; the click heat map (restyled); load speed by region.
   - **Speed scores:** load speed, INP and CLS, each as Google's good / needs improvement / poor split, by region and
     by page.
4. **Profiles and Hours** restyled into the same cards and pills, with the hours' last 14 days as dot columns. Their
   forms and behaviour stay as they are.
5. **New profile kinds**, each with official public data and no key needed:
   - **Stack Overflow:** reputation, answers, questions, gold/silver/bronze badges. The username field holds the
     numeric user id that the API needs.
   - **Codeforces:** rating, max rating, rank, contests, problems solved.
   - **dev.to:** articles, total reactions, total comments.

   The owner adds a profile with their username for any site they use; nothing is seeded.
6. **The analytics additions only start counting once deployed.** Older weeks lack them, and the page says so rather
   than showing zeros as facts.

## Non-goals

- A light theme or a theme switch: the lab stays dark (CLAUDE.md §4). This also leaves out Shortlane's liquid switch.
- Shortlane's demo scaffolding: fake cursor, autoplay, recorder, browser-window frame.
- Changing what the public site collects, beyond the two new speed scores.
- `@vercel/speed-insights` (owner's choice).

## Anti-goals

- **No Shortlane source or prompts in the repo.** It is a paid template and the repo is public. Build only from the
  owner's written description.
- **No invented numbers on any lab page.** Empty states say what is missing.
- **Nothing that weakens the lab gate or the privacy rules.** No raw IP addresses, no new third-party requests from
  public pages, CSP unchanged.
- **No lost behaviour.** Every lab page keeps what it can do today (forms, flags panel, embeds, builds, logout).

## Constraints

- **Layering:**
  - data shaping in `src/core/analytics`, `src/core/profiles` and `src/core/lab`, framework-free and unit-tested;
  - the lab shell and pages in `src/ui/lab` and `src/pages/lab`, in Astro (the lab is not part of the city React app);
  - tokens only in CSS, with lab roles as a `--lab-*` layer defined from the tokens in one place;
  - small files.
- **Interactivity:**
  - plain HTML and links wherever possible: the range pills stay links;
  - the chart tooltip and the menu toggle are small scripts that degrade to readable content without JS;
  - reduced motion respected.
- **Accessibility:**
  - WCAG AA contrast on cards and stage;
  - visible focus;
  - landmarks: the menu is a `nav`, and the current page is marked `aria-current`;
  - the chart has a text equivalent (a table or summary).
- **Retention:**
  - only visitors who accepted the notice have an id, so the rate covers them alone, and the card says so;
  - computed from `analytics_visitors (first_week, last_seen)`: a visitor counts as back if `last_seen` is at least
    7 days after `first_week`;
  - no new personal data is stored.
- **Time on page:** per page, from the existing page-leave times, added to the weekly summary as per-page sums and
  counts.
- **Speed scores:**
  - INP and CLS are measured in the browser with `PerformanceObserver` and sent with the existing speed event;
  - they are summarised in buckets per continent and per page, with Google's thresholds: LCP 2.5 s / 4 s,
    INP 200 ms / 500 ms, CLS 0.1 / 0.25;
  - no new dependency.
- **Profiles:** each new reader follows `github.ts`/`leetcode.ts`: the shared fetch rules, failures stored as a short
  reason, numbers missing rather than 0 when absent.
- **Delivery:** one branch (`feat/lab-redesign`) and one pull request. Next ADR: ADR-078.

## Approaches

- **Restyle each page in place (rejected):** the quickest, but no shared menu, and the pages would drift apart again.
- **A lab layout plus a small set of lab components (picked):** a `LabLayout` with the menu, and components for the
  card, figure card, dot field, line-over-dots chart, dot bar and pill group. Every lab page moves onto it, so later
  pages are consistent by default.
- **Move the lab into the city React app (rejected):** one framework for everything, but a large rewrite of working
  pages, and it would pull the private UI into the public bundle.

## Decided by the owner

- The plan as written up on 2026-12-18 (shell, analytics view, gaps, order).
- The mockup's look.
- Speed scores go in the site's own collector, not `@vercel/speed-insights`.
- Profiles: the owner adds accounts themselves; earlier they said "three now, with a way to add more".

## Builder check: settled by the designer (my calls, 2026-12-18)

1. **Daily detail.** Today only weekly and monthly summaries exist (raw events go when a week closes), so there are
   no daily points.
   - **New stored data:** the weekly summary gains per-day totals (views, visits, emails), and the monthly summary
     keeps them when weeks merge. These are still summaries, so the owner's 5b retention rule holds.
   - **Charts and ranges:** chart points and figure-card dot fields are days where daily totals exist and weeks
     before that. Ranges are measured in days once days exist.
   - **Comparison:** "on the 30 days before" shows only when both periods have daily totals.
2. **Coming back.** A visitor counts as back when they are seen again in any later week. The stored data cannot
   measure "within 4 weeks", so the card says "came back after their first week".
   - Groups are by first week, inside the selected range.
   - The newest week is left out, because it can't have come back yet.
   - "All" stops at 52 weeks, because visitors unseen for a year are pruned.
3. **Invited guests.** A session limited to some paths (an invite) gets the lab shell with no menu and no sign-in
   details. Only the owner's full session sees the menu.
   - New owner sessions record how they signed in (`via`: password or Google).
   - Sessions opened before this show no sign-in line.
4. **Speed scores.**
   - **INP and CLS:** one reading per page view, including pages reached inside the site, sent when the page is left.
   - **Load speed:** the good / needs improvement / poor split uses LCP only, and only on full page loads. Views
     without an LCP are counted and shown as "no reading". First-byte time stays as it is.

## Left to the builder

- Icon drawings: simple line icons inline as SVG, original.
- The exact dot-field sizes, and how a figure card picks its 14-day series.
- How "every public page" is listed: routes plus project pages from content.
- How the Google status is read: `googleReady(privateSettings().google)`.
- How the new summary fields are stored so older weeks still read: optional fields; the page shows "from <date>" when a
  range starts before them.
- Ordering inside the menu's Build group.
