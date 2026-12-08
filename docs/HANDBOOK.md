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
| change a flag's default in `flags.json` | `tests/unit/content/site.test.ts` |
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
- **Add:** copy `src/content/projects/six-layer-ecu.md` to `<slug>.md`. The file name must equal
  `slug`, and `order` must be a number no other project uses (`lab-sample` already has 99). Keep
  the five `##` headings. If skills were used, add the slug to their `usedIn` in
  `src/content/skills/skills.json`.
- **Edit:** change the Markdown. Lines starting `TODO(owner):` show highlighted in dev and are
  hidden in production.
- **Hide:** set `visibility: unlisted` (reachable by link, noindex, not listed) or `lab` (only
  behind the lab login). Then **remove the slug from every `usedIn` in `skills.json`**: skills may
  only point at public projects, and verify fails until you do.
- **Check:** `npm run verify`.

*Tested: a new public project appeared on `/projects` and the landing page. An unlisted
`orion-website` vanished from `/projects`, its page stayed reachable with `noindex`, and verify
flagged the stale `usedIn` until it was removed. A duplicate `order` failed verify.*

## Feature a project on the landing page
Set `featured: true` (public projects only) and choose its position with `order` (lower comes
first). Optional: `sceneProp: billboard` puts it on a 3D billboard. **Check:** `npm run verify`,
then look at the "Featured projects" strip in `npm run dev`.
*Tested: the trial project showed in the landing strip.*

## Add a job
Copy `src/content/experience/lead.json` to `<anchor>.json`. Every name in its `skills` must exist
in `skills.json`, and that skill's `usedIn` must list the new anchor. Add the anchor to
`tests/unit/content/experience.test.ts`. **Check:** `npm run verify`.
*Tested: a trial role with a new skill linked in both directions passed the integrity test.*

## Add a skill
In `src/content/skills/skills.json`, add `{ "name": "…", "usedIn": ["<public-project-slug>",
"<role-anchor>"] }` to a group's `items`. `usedIn` may be empty. **Check:** `npm run verify`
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

## Add a 3D prop
Follow **"How to add an interactive prop (5 steps)"** in [`docs/SCENE.md`](SCENE.md#how-to-add-an-interactive-prop-5-steps):
register it, build it, make it interactive, animate and theme it, then wire it in and test.
Link a project to it with `sceneProp: <id>`.
*Tested: not re-run in T5. Every existing prop (`orion-ev`, `lidar-scanner`, `pcb-tower`,
`can-stream`, `battery-tower`, `billboard`, `workstation`, `trophy`, `singularity`) was built by
these steps in phase 06, and `tests/unit/core/scene/props.test.ts` covers each one.*

## Switch the scene theme
- **For everyone:** in `src/core/scene/themes/index.ts`, set
  `export const DEFAULT_THEME = desertDune;` (or another theme).
- **To let visitors switch:** set `"sceneThemeSwitcher": true` in `flags.json`. In dev, try any
  theme from the browser console: `__hvsScene.setTheme('desertDune')`.
- **A new theme:** "How to add a theme" in `docs/SCENE.md`.
**Check:** `npm run verify`, then look at it in `npm run dev`.
*Tested: switching `DEFAULT_THEME` to `desertDune` type-checked and built.*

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
- **Default for everyone:** set `true`/`false` in `src/content/site/flags.json`, then update
  `tests/unit/content/site.test.ts`.
- **Per deployment:** set `PUBLIC_FLAG_<NAME>` in Vercel (e.g. `PUBLIC_FLAG_AI_CHAT=true`) and
  redeploy.
- **Just for you, live:** sign in to the lab and use the flag panel on `/lab`. It affects your
  session only.
Flags: `aiChat`, `sceneThemeSwitcher`, `soundFx`, `labTeaser`, `webgpu`, `gyro`.
*Tested: `aiChat: true` put `data-flags="aiChat labTeaser"` on every page, and the flags test
flagged the changed default.*

## Update the resume PDF
Replace `public/resume.pdf` (keep the name: the nav, footer, contact page and `profile.json` link
to `/resume.pdf`). If the resume's **facts** changed, update `src/content/**` to match. That's
the source of truth for the site, so don't invent anything the PDF doesn't say. Keep a copy in
`docs/source/resume.pdf`. **Check:** `npm run verify`; the footer e2e spec checks that `/resume.pdf`
returns 200.
*Tested: the path is referenced in `nav.json` and `profile.json`, and the footer e2e spec
requests it.*

## What to do if CI fails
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
