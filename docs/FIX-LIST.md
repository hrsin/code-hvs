# Fix list (owner, 2026-12-17)

Status: **answered (2026-12-17).** Done: step 0 (neon-deck's newer work, ADR-061) the quick fixes (ADR-062) the wording (ADR-063) and the look and feel: items 1, 2, 3, 8, 11 and 7b (ADR-065 to 070). Item numbers are the owner's.
Tick an item only when it is verified in the running site and `npm run verify` passes.

- **Effort:** S = one small change; M = one component or page; L = several parts or a new system.
- **Test:** easy = a unit or e2e check settles it; look = needs the owner's eye; hard = needs live accounts, real traffic, or many devices.

| # | Item | Effort | Test | Waiting on |
|---|---|---|---|---|
| 4 | Remove the text between sections | S | easy | — |
| 12 | Softer night toggle rim, more depth | S | look | — |
| 14 | Experience section: titles only, details on demand | S | easy | — |
| 9 | Menu on every page | S–M | easy | — |
| 15 | Wording: software engineer, any sector | M | look | — |
| 7a | Contact page: own text, links go to it | S | easy | — |
| 1 | Distinctive buttons | M | look | look approval |
| 2 | Spine-style menu opening | M | look | look approval |
| 3 | Home cards, capsule-recorder feel | M | look | look approval |
| 8 | Draggable section cards | M | hard | after 3 |
| 11 | About: new roles animation, no helix | M | look | look approval |
| 10 | About: daily hours chart | M | easy | 5a and its database, to enter hours |
| 7b | Contact form with a reacting 3D structure | L | hard | look approval |
| 13 | Projects index and project pages | L | look | look approval |
| 6 | One private file for secrets and personal data | S–M | easy | — |
| 5a | Lab login with user ID, plus Google | M | hard | Google keys |
| 5b | Lab analytics dashboard | L | hard | database account |
| 5c | Coding and social profile tracking | L | hard | database account |

## What the code and references show

- **Branch:** PR #1 is merged. New work starts from `main`, not `feat/neon-deck-ui`.
- **neon-deck moved on:** `D:\ui-components\neon-deck` changed after it was copied here on 2026-12-15 (a day/night brush, reworked
  buildings, street and signs). Merged into the site first, on branch `feat/neon-deck-sync`.
- **References:** the four uberdesigner items are paid ("pro"). Their licence forbids sharing the template, prompt or files, and this
  repo is public. So: original components inspired by the look, with none of their source or prompts in the repo.

## Items

### Quick fixes (done 2026-12-17, branch `feat/quick-fixes`)
- [x] **4. Text between sections.** Delete `FlightLines`, its CSS, `copy.flightLines` and its schema rule.
- [x] **12. Toggle.** `SkySwitch.css`: the rim is 1.5px cyan mixed with white. Thinner, dimmer rim at night; inset shadow and a darker
      well so it sits into the bar.
- [x] **14. Experience section.** Today the first role opens by itself and others open on hover. Show the titles only; a
      chevron button opens one role's team, dates and details. All closed at first; no opening on hover.
- [x] **9. Menu everywhere.** Pages cover the menu and make it inert; project pages hide it. Put it above About, Projects, Contact and
      project pages, with the right station lit. Check Escape (closes the menu first, then the page), focus and the back button.
      The lab and the 404 page use the older shell, which has its own nav.
- [x] **7a. Contact page.** `/contact` exists, but the menu and About's button go to the home section. Point them at the page, and add
      brief text. The home section keeps its form.

### Needs a look approved first
- [x] **1. Buttons.** `Action.tsx` has two looks, electric and liquid; the form button is a third. Design one family for all.
- [x] **2. Menu.** A tab on a glass spine at the window's edge; it runs along the spine, then spills into the panel. The metro line,
      stations and train stay inside. Reuse the section rail's side or the opposite one, so the two do not collide.
- [x] **3. Home cards.** Dark frosted glass, a beam of light over the key figure, dot-matrix numerals, small mono captions, a capsule
      control. Tied to the scene: the beam takes the section's neon colour, and day mode has its own version.
- [x] **8. Dragging.** Each section's card drags in any direction within a limit, with spring resistance at the edge. Links, text
      selection, the card's own scrolling and the orbiting project cards keep working. Off for reduced motion; on phones only from a
      handle, so the page still scrolls. Proposal: it stays where it is dropped and returns when the section changes.
- [x] **11. Roles.** Replace the helix strand in `Roles.tsx`. Proposal: a neon tower in cross-section, one floor per role, with a lift
      that travels as you scroll and lights the floor being read. (A metro line would repeat the menu.)
- [x] **7b. Contact form.** Proposal: a rooftop signal mast beside the form. Each valid field adds a lit segment; sending fires the
      beacon; an error flickers the segment at fault. The form works fully without it.
- [x] **13. Projects.** The reference is a curved strip of large pictures with category filters and a strip/grid switch; a case page
      has a short statement, facts (year, client, work, role), a long picture run and a link to the next project.
      **Owner:** there are no photos or videos and the project content stays as it is. Take only the layout, positioning and
      interactivity, for a new separate projects page. The pictures are the drawings the project cards already have.

### Content-led
- [x] **10. Daily hours.** The chart already supports GitHub, Coding, Gaming, YouTube, Socials, Relaxing and All hours; each shows once
      `activity.json` has data for it. The hours in `D:\ui-components\pulse` come from `make-sample.mjs`: they are invented, so they
      cannot be published as the owner's (CLAUDE.md §2).
      **Owner:** hours are not recorded yet. The chart adapts to whatever data points exist (kinds, days, gaps), and the lab gets a
      form to enter them. Until then the page shows only GitHub's.
      **Done (2026-12-18, ADR-077):** `/lab/hours` records hours per kind per day; the About chart reads them live from
      `/api/activity` and falls back to GitHub alone.
- [x] **15. Wording.** **Owner:** do not name sectors or say "open to any domain"; just stop narrowing the skills to one sector or
      application. Edit `profile.json`, `city.json` and `seo/pages.ts`. Résumé facts stay; the race-car work is where they happened.

### Private side
- [x] **6. One private file.** `.env.local`, from the template `.env.example`, read through one typed module (ADR-072). `npm run private`
      lists what is set. Vercel needs the same names; on 2026-12-17 it had none set. The phone number is out of the current files. It
      stays in the git history unless the history is rewritten, which needs the owner's explicit yes.
- [x] **5a. Login.** A user ID and a password hash (`npm run lab-password`), plus Google sign-in for the owner's address only (ADR-074).
      The owner is the only account. The owner creates the Google keys (DEPLOY.md, section 8) and sets the new names in Vercel.
      Lab redesign (ADR-078): the lab menu shows how you signed in and whether Google sign-in is on; invited guests see neither.
- [x] **5b. Analytics.** Needs a database and a small event collector (the site has neither): visits, pages, time, retention, clicks for
      the heatmap, device, country, projects viewed, emails sent, load time by region. No raw IP addresses; a privacy note on the site.
      Real numbers only start once it is live. The earlier plan listed analytics as a non-goal; record the change in DECISIONS.md.
      Built (ADR-075): own collector, Neon, `/privacy`, `/lab/analytics`. The owner adds Neon and `CRON_SECRET` (DEPLOY.md, section 9).
      Lab redesign (ADR-078): 7/30/90-day and all ranges, daily figures, least-visited pages, "come back" retention, time per page,
      and speed scores (load, response, layout shift) by region and page from the site's own collector. Daily figures count from the deploy.
- [x] **5c. Profiles.** GitHub has an official API. LeetCode has no official public one, so its feed can break. LinkedIn gives no
      API for personal profile statistics: manual entry or its data export. A daily job stores a snapshot of each.
      **Owner:** these three for now, with a way to add more. So a profile is a row in the database (name, link, how it updates,
      which numbers it has), not code. Suggested next, for a job seeker: Stack Overflow (official API) if answers are posted there;
      one contest site, Codeforces (official API) or HackerRank (manual); Kaggle for the data and ML side (manual);
      one place for articles, such as dev.to (official API); and a job-application log (manual: applied, replied, interview, offer).
      Lab redesign (ADR-078): Stack Overflow, Codeforces and dev.to readers added; the owner adds the profiles in the lab.

## Order

0. **neon-deck's newer work:** done.
1. **Quick fixes:** 4, 12, 14, 9, 7a: done.
2. **Wording:** 15: done.
3. **Look and feel:** mockups of 1, 2, 3, 11 and 7b together, so they read as one family; then build 1 → 3 → 8 → 2 → 11 → 7b.
4. **Content-led:** 10 and 13, when their material is in.
5. **Private side:** 6 → 5a → 5b → 5c. Can run beside 3 and 4, since it shares almost no files with them.

## The owner's answers (2026-12-17)

1. **neon-deck's newer work:** bring it in first.
2. **Hours:** not recorded yet; the chart must adapt to the data given, and the lab needs a way to enter it.
3. **Sectors:** don't mention any; only stop limiting the scope to one.
4. **Projects:** no photos or videos; content stays; use the reference for layout, positioning and interactivity only.
5. **Analytics and profiles:** a free database plan is fine; three profiles now, with a way to add more.
6. **Model licences:** yes, the four `.glb` files may be in this public repo.

## Still open

- [x] **First start is slow:** fixed on 2026-12-17 (ADR-073). With an empty browser cache it took 30 to 36 s on the owner's laptop and
  now takes under 4 s; later visits went from 10 to 18 s to under 3 s (both without download time). The wait was shader programs, not
  the reflections themselves. The scene looks the same.
