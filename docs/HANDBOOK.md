# HANDBOOK: Owner recipes

Short, task-first recipes for keeping the site up to date. Each one ends with **check**: what to
run before you commit. The detailed field references live next to the files:
[`src/content/README.md`](../src/content/README.md) (content), [`docs/SCENE.md`](SCENE.md)
(3D), [`src/lab/README.md`](../src/lab/README.md) (lab) and [`docs/DEPLOY.md`](DEPLOY.md)
(hosting).

> **Tested.** On 2026-12-08 (phase 11, T5) Claude followed every recipe once on a scratch copy,
> then reverted it. Each recipe below notes what was checked. Commands are written for
> PowerShell; in Git Bash, prefix lab paths with `MSYS_NO_PATHCONV=1`, otherwise `/lab/...` is
> rewritten into a Windows path.

**Content tests that pin today's content.** A few unit tests guard the resume facts on
purpose. They fail when you *deliberately* change those facts, and that's expected: update the
test in the same commit.

| If you… | Update |
|---|---|
| add or remove a role | `tests/unit/content/experience.test.ts` (the list of role anchors) |
| change the five resume projects' visibility or featured state, or add a lab project | `tests/unit/content/projects.test.ts` |
| change a flag's default in `content.yaml` | `tests/unit/content/site.test.ts` |
| add a behavior to the defaults | `tests/unit/core/behaviors/batch2.test.ts` (registry list) |

---

## Run the site locally
```powershell
npm ci             # once, or after package.json changes
npm run dev        # http://localhost:4321, live reload; owner TODOs are highlighted
npm run build; npm run preview -- --port 4322   # the production build, served the way Vercel serves it
```
*Tested: the dev server started and served `/`.*

## Add, edit or hide a project
- **Add:** in `src/content/content.yaml`, copy an entry under `projects`. `slug` and `order` must be ones no other project uses (`lab-sample` already has 99). Keep
  the five `##` headings. If skills were used, add the slug to their `usedIn` under
  `skills` in the same file.
- **Edit:** change the entry; `body` is its write-up, in Markdown. Lines starting `TODO(owner):` show highlighted in dev and are
  hidden in production.
- **Hide:** set `visibility: unlisted` (reachable by link, noindex, not listed) or `lab` (only
  behind the lab login). Then **remove the slug from every `usedIn` under `skills`**: skills may
  only point at public projects, and verify fails until you do.
- **Check:** `npm run verify`.

*Tested: a new public project appeared on `/projects` and the landing page. An unlisted
`orion-website` vanished from `/projects`, its page stayed reachable with `noindex`, and verify
flagged the stale `usedIn` until it was removed. A duplicate `order` failed verify.*

## Choose how a project appears in the city
Every public project is on the orbiting cards and the Projects page, sorted by `order`. Its card is
the `card:` block of its entry in `src/content/content.yaml` (fields in `src/content/README.md`). **Check:** `npm run verify`
(it fails if a public project has no card).

## Add a job
In `src/content/content.yaml`, copy an entry under `experience`. Every name in its `skills` must exist
under `skills`, and that skill's `usedIn` must list the new anchor. Add the anchor to
`tests/unit/content/experience.test.ts`. **Check:** `npm run verify`.
*Tested: a trial role with a new skill linked in both directions passed the integrity test.*

## Add a skill
In `src/content/content.yaml`, under `skills`, add `- name: …` to a group's `items`, with
`usedIn: [<public-project-slug>, <role-anchor>]` on the next line. `usedIn` may be empty. **Check:** `npm run verify`
(the integrity test checks both directions).
*Tested together with the job above.*

## Change colours, fonts or motion (site-wide)
1. Edit the JSON in `src/design/tokens/`: `color.json` (palette), `typography.json` (families,
   sizes), `motion.json` (durations, easing), and also `spacing`, `radius`, `shadow` and `z`.
   Change **primitives** to restyle everything, or a **semantic** alias (e.g.
   `color.semantic.accent`) to retarget one role.
2. `npm run tokens` regenerates `src/design/generated/tokens.{css,ts}`. `dev`, `build` and
   `verify` do this for you.
3. Colours: `npm run contrast` checks WCAG AA for every text and background pair.
4. A **new font family** also needs its package: `npm i @fontsource/<font>`, an `@import` in
   `src/design/styles/fonts.css`, the family in `typography.json`, and a line in
   `docs/DECISIONS.md` (it's a new dependency).
**Check:** `npm run verify`.
*Tested: `motion.duration.250` → 260ms regenerated `--dur-base: 260ms`.*

## Change one button vs. all buttons (three levels)
1. **All buttons:** edit the `--btn-*` component tokens in `src/ui/components/button.css`, or
   the design tokens they point at.
2. **A kind of button:** use or restyle a variant: `<Button variant="ghost">` / `hud` /
   `danger` / `link`, and `size="sm|md|lg"` (the `[data-variant]` rules in `button.css`).
3. **One button only:** `<Button tokens={{ bg: 'accent' }}>…</Button>`. The text colour and glow
   follow (`on-accent`, `glow-accent`). Or use `style="--btn-radius: 0"`, a `class`, or extra
   behaviors: `behaviors={['magnetic']}`, with `'-ripple'` to remove a default.
**Check:** `npm run verify`; look at it in `npm run dev`.
*Tested: `tokens={{ bg: 'accent' }}` on the hero CTA rendered
`style="--btn-bg: var(--color-accent); --btn-fg: var(--color-on-accent); --btn-glow: var(--glow-accent)"`
on that button only.*

## Add a behavior
1. Create `src/core/behaviors/<name>.ts` exporting `name` and
   `attach(el, opts) => cleanup`. Respect reduced motion
   (`prefersReducedMotion()` from `core/motion/reducedMotion`) and return a cleanup that undoes
   everything.
2. Register it: import it in `src/core/behaviors/index.ts`, add it to `DEFAULT_BEHAVIORS` and
   to the `BehaviorName` union. Then update the registry list in
   `tests/unit/core/behaviors/batch2.test.ts`.
3. Use it: `data-behavior="<name>"` on any element, or `behaviors={['<name>']}` on a component.
   Options go in `data-behavior-opts='{"<name>":{…}}'`.
4. Add a unit test next to the others in `tests/unit/core/behaviors/`.
**Check:** `npm run verify`.
*Tested: a trial behavior attached from `data-behavior` in a jsdom test, and the registry test
flagged the new name until it was listed.*

## Change the 3D city
See "Changing things" in [`docs/SCENE.md`](SCENE.md#changing-things). If the first view changes, run
`npm run dev` and, in another terminal, `npm run capture:stills`. Then `npm run mist`: the mist behind the gates is made
from those pictures (ADR-105). Visitors see the city as a film first: it needs recording again after any change to the
city or its words (DEPLOY.md, section 10). `?film=off` shows the live city.

## Change the home page's accent, headlines or opening
- **Accent:** brass is the default. For teal, add `data-brand="teal"` to `<html>` in `src/ui/layout/CityLayout.astro`.
  Their colours are `--brand…` at the top of `src/ui/city/styles.css`. The city's own signs stay gold.
- **Headlines:** `city.copy.headlines` in `src/content/content.yaml`, a line to an entry. Each line fills its column by itself.
- **The three figures:** `stats` in the same file. The way each comes in is `HOW` in `src/ui/city/type/Figures.tsx`.
- **Opening:** its times, and how long the gates wait for a picture (`WAIT`), are in `src/core/city/opening/tempo.ts`. What
  a screen reader says is `city.copy.gates` in `content.yaml`. It comes back after 30 days; to see it again at once, open
  the site in a private window.
- **The bar** (Projects, Experience, Résumé, Contact): `city.copy.ways` in `content.yaml`.
- **The warning before flying, and the words while the city loads:** `city.copy.flying` in the same file.
- **Check:** `npm run verify`, then `npm run test:e2e -- city-nav city-scene contrast`.
- **Your name:** after changing it in `content.yaml`, run `npm run nameplate`, which measures how wide it is, so that it fits the plate on the gates (ADR-138).

## Change the city's words
Headings, button-side copy, the three headline numbers and the tool belt are under
`city` in `src/content/content.yaml`. **Check:** `npm run verify`.

## Add a lab project and send a reviewer an invite
1. Add a project as above with `visibility: lab` (and a unique `order`). It renders only at
   `/lab/projects/<slug>` and on the lab home, behind the login. Add the slug to
   `tests/unit/content/projects.test.ts`'s lab list.
2. For an interactive demo, see `src/lab/README.md`: an Astro page, an island, or a static build
   in `lab-builds/<name>/`.
3. Mint an invite. `LAB_SECRET` must equal the **production** value (put it in `.env.local`):
   ```powershell
   npm run invite -- --days 7 --scope /lab/projects/<slug>
   ```
   Send the printed `https://code-hvs.com/lab/invite?token=…` link. It opens only that path and
   anything below it, for 7 days. A static build needs a second
   `--scope /lab/builds/<name>`. To revoke every invite, rotate `LAB_SECRET` in Vercel.
**Check:** `npm run verify`.
*Tested: the invite set the session cookie, opened `/lab/projects/lab-trial`, and was
redirected to the login on `/lab` (outside its scope).*

## Toggle a feature flag
- **Default for everyone:** set `true`/`false` under `flags` in `src/content/content.yaml`, then update
  `tests/unit/content/site.test.ts`.
- **Per deployment:** set `PUBLIC_FLAG_<NAME>` in Vercel (e.g. `PUBLIC_FLAG_AI_CHAT=true`) and
  redeploy.
- **Just for you, live:** sign in to the lab and use the flag panel on `/lab`. It affects your
  session only.
Flags: `aiChat`, `sceneThemeSwitcher`, `soundFx`, `labTeaser`, `webgpu`, `gyro`.
*Tested: `aiChat: true` put `data-flags="aiChat labTeaser"` on every page, and the flags test
flagged the changed default.*

## Update the resume PDF
Replace `public/resume.pdf` (keep the name: the nav, footer, contact page and `profile` in `content.yaml` link
to `/resume.pdf`). If the resume's **facts** changed, update `src/content/**` to match. That's
the source of truth for the site, so don't invent anything the PDF doesn't say. Keep a copy in
`docs/source/resume.pdf`. The repository is public, so leave your phone number out of both. **Check:** `npm run verify`; the footer e2e spec checks that `/resume.pdf`
returns 200.
*Tested: the path is referenced in `content.yaml`, and the footer e2e spec
requests it.*

## Tell apart where visitors come from (UTM tags)

The lab's analytics (`/lab/analytics`, "Where visits come from") gives each visit one channel. PDF
readers, mail apps and messengers usually send no referrer, so those visits look "Direct" unless the
link carries a tag. Add `?utm_source=` to the links you share:

- On the resume PDF: `https://code-hvs.com/?utm_source=resume`
- In a cold email: `https://code-hvs.com/?utm_source=email&utm_campaign=<company>`
- On LinkedIn or GitHub profiles: `?utm_source=linkedin`, `?utm_source=github`

Tags are lowercased; `utm_campaign` shows under "Tagged links" as `source / campaign`. To count a
link as a project demo that the page can't guess, give it `data-track="demo"` (ADR-079).

## What to do if CI fails
`main` takes changes only through a pull request whose **all checks passed** check is green (ADR-130).
That check only sums up the others: look at the one that failed. A PR that changes nothing but
Markdown in `docs/`, `prompts/` or the root shows the browser tests as skipped, and that's expected.

1. Open the run: GitHub → **Actions**, or `gh run list` then `gh run view <id> --log-failed`.
2. **`verify` failed:** run `npm run verify` locally. It's the same command.
3. **`e2e (<project>)` failed:** download the `playwright-report-<project>` artifact from the run
   and open it with `npx playwright show-report <folder>`, or open a trace with
   `npx playwright show-trace <trace.zip>`. Reproduce with
   `npx playwright test --project=<project> <spec>`.
4. **`lhci` failed:** download `lighthouse-reports`. A 401 or login page means the preview
   bypass secret is missing (DEPLOY.md §5).
5. Timing-only failures on CI (a loader or a fade that's slower than locally) are usually
   runner load. Rerun the job once (**Re-run failed jobs**). If it fails again, it's real.
*Tested: used on 2026-12-07/08 to diagnose the first CI runs (Firefox had no WebGL, plus slow
private runners).*
