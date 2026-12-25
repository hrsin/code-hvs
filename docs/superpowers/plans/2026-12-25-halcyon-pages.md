# Halcyon's Detail Pages and Menu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The pages over the city and the menu wear the same signs, lettering and colours as the home page, with every layout, word and feature where it is.

**Architecture:** The pages take their looks from custom properties on `.about` (`about/shared/theme.css`), `.sc-root` (`showcase/tokens.css`) and `.metro` (`MetroMenu.css`), and the drawings read those same properties. So most of the work is giving these properties the `--sign-*` values that ADR-099 brought in, and swapping plates and buttons for `Sign` and `SignAction`. Two drawings need code: the helix gets a colour for each category, and the mast gets new lamp colours.

**Tech Stack:** Astro, React, TypeScript strict, WebGL 2 (helix), three.js (map, mast, wall), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-25-halcyon-pages-design.md`

## Global Constraints

- Work in `D:/explore/code-hvs-halcyon` on `feat/halcyon-city`. `CLAUDE.md` applies: PROGRESS before and after each task, the parts of `npm run verify` before each commit (they may run side by side), no new dependency.
- Layouts, words, addresses, keyboard use and features stay as they are. No new facts.
- Federo (`--sign-face`) for headings, project names and buttons: weight 400 only, `font-synthesis-weight: none`, never under 18 px. IBM Plex Sans for text; IBM Plex Mono for dates, tags and labels.
- Plates are dark by day, at dusk and by night: `--sign-pane` at 92% on these pages. What stands on a plate never has a day version. What stands outside one follows the time of day.
- Gold (`--sign-gold`; `--sign-accent` outside plates) only for accents, what is chosen and what can be pressed. Drawings are teal. No cyan, magenta, lime or violet on these pages or in the menu.
- Contrast 4.5:1 for text, 3:1 for large text and controls, in all three moods. If a colour fails, change the colour.
- `src/core/**` imports nothing from `src/ui/**`. Files stay under about 250 lines. The lab, `/privacy` and the 404 page do not change.
- Browser tests run against one build and one server (`npm run build`, `npm run preview -- --port 4322`). Rebuild after every source change. Run the 3D file (`city-scene`) apart from the others.

## Review Focus

1. A project opened by its address, from the city's plate, and from the Projects page all show the same page, at every width. (Task 1)
2. The time of day is switched while a page is open: the drawings on dark plates do not change to a day version, and the text outside plates does. (Tasks 4 and 5)
3. The menu is opened over a page by day: its text is readable on the dark panel, and nothing on the page behind changes colour for good. (Task 3)
4. The helix falls back to its 2D drawing without WebGL: a chosen category still lights in its own colour. (Task 5)
5. Long words in Federo at 320 and 360 px (role titles, project names, the email address) stay inside the page. (Tasks 2, 5 and 6)

## File map

| File | Change |
| --- | --- |
| `src/ui/city/projects/screen.css` (new) | The rule that sizes a project's picture, imported by `Screen.tsx` |
| `src/ui/city/about/shared/theme.css` | The pages' colours; everything else reads them |
| `src/ui/city/ui/sign/SignAction.tsx` | Learns `done`-less links with a leading arrow (`back`) |
| `src/ui/city/ui/MetroMenu.css`, `SiteMenu.tsx`, `scrollbar.css` | The menu and the scroll bar |
| `src/core/city/about/helix/renderer.ts` | One mark colour to a category |
| `src/core/city/contact/mast.ts` | Lamp and beacon colours |
| `src/ui/city/showcase/tokens.css`, `ProjectPage.module.css` | A project's page |

---

### Task 1: A project's picture fits its page

**Files:**
- Create: `src/ui/city/projects/screen.css`
- Modify: `src/ui/city/projects/Screen.tsx`, `src/ui/city/projects/ProjectsPage.css`
- Test: `tests/e2e/projects.spec.ts`

**Interfaces:**
- Produces: nothing new; `Screen` brings its own style wherever it is used.

- [ ] **Step 1: Write the failing test**

```ts
for (const width of [1440, 390])
  test(`a project opened by its address does not scroll sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/projects/six-layer-ecu');
    const project = page.getByRole('dialog');
    await expect(project.locator('canvas').first()).toBeVisible();
    await expect.poll(() => project.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
    const picture = (await project.locator('canvas').first().boundingBox())!;
    expect(picture.width / picture.height).toBeCloseTo(8 / 5, 1);
  });
```

- [ ] **Step 2: Run it** on the build: it passes there, and guards it. The fault shows only on the development server: check there that no stylesheet has the `.screen` rule before the change, and that one has it after.
- [ ] **Step 3: Move** the `.screen { display; width; aspect-ratio }` rule from `ProjectsPage.css` to `screen.css` and import that in `Screen.tsx`. The `.work .screen` rules stay. They must still win over it: check the grid's wide first card keeps 21 / 9.
- [ ] **Step 4: Run** the new test and all of `projects.spec`. Expected: PASS.
- [ ] **Step 5: Commit** `fix(city): a project's picture fits its page when opened directly`.

### Task 2: The pages' shared look

**Files:**
- Modify: `src/ui/city/styles.css`, `src/ui/city/about/shared/theme.css`, `src/ui/city/about/AboutPage.css`, `src/ui/city/about/AboutPage.tsx`, `src/ui/city/about/shared/CityPage.tsx`, `src/ui/city/about/shared/PageFoot.css`, `src/ui/city/about/shared/Picker.css`, `src/ui/city/ui/sign/SignAction.tsx`, `src/ui/city/ui/sign/sign.css`, `src/ui/city/projects/ProjectsPage.tsx`, `src/ui/layout/CityLayout.astro`, `docs/DECISIONS.md`
- Test: `tests/e2e/city-nav.spec.ts`

**Interfaces:**
- Consumes: `Sign`, `SignAction`, the `--sign-*` properties.
- Produces:
  - `.about` maps the site's names to the signs' as `.ui` does (`--display`, `--cyan`, `--magenta`, `--amber`, `--lime`, `--print`), and sets `--mark: var(--sign-accent)`, `--sign-pane: rgb(6 20 24 / 0.92)`, `--plate-solid: var(--sign-glass)`.
  - The drawing colours `--grain-quiet`, `--grain-deep`, `--grain`, `--grain-lit`: teal. On `.about` they follow the time of day; on `.about .sign` they are always the dark version.
  - `SignAction` takes `back?: boolean` (a left arrow before the label) and `ref?: Ref<HTMLButtonElement>` for its button form.

Starting values. Dark: quiet `#17454a`, deep `#1f7078`, body `#4fb3b0`, lit `#e4fbf5`. By day outside plates: quiet `#a9cdc9`, deep `#5fa19d`, body `#1c6f73`, lit `#0b3b40`.

- [ ] **Step 1: Write the failing test**; and in "the home page's buttons are signs in the city's lettering" delete the last two lines, which say the opposite.

```ts
test("the pages over the city wear the city's lettering and signs", async ({ page }) => {
  for (const path of ['/about', '/projects', '/contact']) {
    await page.goto(path);
    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('h1'), path).toHaveCSS('font-family', /Federo/);
    await expect(dialog.getByRole('button', { name: 'Back to the city' }), path).toHaveClass(/sign-action/);
    await expect(page.locator('.about .action--liquid'), path).toHaveCount(path === '/contact' ? 1 : 0);
  }
  await page.goto('/experience');
  await expect(page.locator('.about .sign')).toHaveCount(4); // the time, the roles, the helix, the stories
});
```

  The contact page keeps its liquid button until Task 7, which changes that count to 0.

- [ ] **Step 2: Run it.** `E2E_PROJECTS=chromium npx playwright test city-nav -g "city's lettering and signs"`. Expected: FAIL, Chakra Petch.
- [ ] **Step 3: Colours.** Rewrite `theme.css` to the values above. In `AboutPage.css`: `--veil` becomes `6 14 20` (day `236 239 238`); `--sky` takes the city's own sky: night `#0a1626` to `#1c3a55`, dusk `#1d3040` over `#6a4a4a` to `#b9774a`, day `#8fb9d6` to `#eae6dc`. Dusk needs a rule of its own on `html[data-mood='dusk']`.
- [ ] **Step 4: Plates.** The four `about__plate` elements in `AboutPage.tsx` become `Sign` with their other class; the `ul` of stories goes inside one. Remove `.about__plate`'s look and `--cut-corners` where nothing else uses it. The tower is `position: sticky` inside its plate, so the plate gets no `overflow`. `.home-map`'s phone plate takes the same pane colour.
- [ ] **Step 5: Buttons and lettering.** "Back to the city" is a `SignAction back`, keeping its `ref`, `aria-label` and shorter label under 620 px. Both `Action`s become `SignAction`s with their labels. Headings lose their bold weights and negative letter spacing. Federo runs narrower than Chakra Petch: keep the sizes, check that nothing wraps worse. Picker segments: teal, gold when chosen.
- [ ] **Step 6: The foot** is `--sign-glass` with a 1 px gold line above, cream text, in all moods.
- [ ] **Step 7: Preload** Federo on every page, not only the home page.
- [ ] **Step 8: ADR-104** in `DECISIONS.md`: the decision, the alternatives, and the owner's four calls. It ends the violet of the pages and the Ferrofluid buttons (ADR-082) there.
- [ ] **Step 9: Run** the new test, `city-nav`, `about-page`, `responsive`, `a11y`, `contrast`. Expected: PASS, except contrast on parts later tasks recolour; list any such failure in the ledger by name and clear it in its task.
- [ ] **Step 10: Commit** `feat(city): the pages over the city wear its signs (ADR-104)`.

### Task 3: The menu and the scroll bar

**Files:**
- Modify: `src/ui/city/ui/MetroMenu.css`, `src/ui/city/ui/SiteMenu.tsx`, `src/ui/city/ui/scrollbar.css`, `src/ui/city/styles.css` (`--spine`, `--spine-open`)
- Test: `tests/e2e/city-nav.spec.ts`, `tests/e2e/contrast.spec.ts`

**Interfaces:**
- Consumes: `--sign-*`.
- Produces: `.metro` sets the signs' colours for itself, as `.sign` does, so it is dark at every time of day.

- [ ] **Step 1: Write the failing test**

```ts
test('the menu is a dark sign by day too, lit in gold', async ({ page }) => {
  await page.goto('/about');
  await page.locator('.metro__toggle').click();
  const station = page.locator('.metro__station', { hasText: 'Projects' });
  await expect(station).toHaveCSS('font-family', /Federo/);
  await expect(station).toHaveCSS('text-transform', 'none');
  await station.focus();
  await expect(station).toHaveCSS('color', 'rgb(238, 191, 98)');
  await expect(page.locator('.metro__board')).toHaveCSS('color', 'rgb(255, 179, 71)');
});
```

  In `contrast.spec.ts` add a case for each theme and size: open the menu on `/about`, wait for its panel, and measure `.metro__menu`. The board is left out: its pattern of dots is over its letters, and it is hidden from screen readers.

- [ ] **Step 2: Run them.** Expected: FAIL, Chakra Petch in capitals.
- [ ] **Step 3: Colours.** On `.metro`, set the same `--paper…`, `--ink`, `--line` values as `.sign`, `--display: var(--sign-face)`, `--cyan` and `--magenta` to `--sign-gold`. `--spine` is `rgb(6 20 24 / 0.86)`, `--spine-open` `rgb(6 20 24 / 0.95)`, in all moods. In `SiteMenu.tsx` every station's `light` is `var(--sign-gold)`.
- [ ] **Step 4: Details.** Station names as written, weight 400. The panel's rim is one line that follows its moving shape (`metro__rim`), so the second, inner line is drawn on `.metro__menu`, 6 px in, and shows only once the panel is open. The board: `#ffb347` on `#0a0803`, IBM Plex Mono 18 px. The rails are brass, the train and what is aimed at gold. The toggle's word is Federo 18 px; check that it fits the tab at both sizes.
- [ ] **Step 5: Scroll bar:** gold, brass by day, brighter when pointed at, on `--ink`.
- [ ] **Step 6: Run** both tests, `city-nav`, `a11y`. Expected: PASS. Look at it over the city and over a page, by day and by night, at 1440 and 390 px, opening and closing.
- [ ] **Step 7: Commit** `feat(city): the menu as a station sign of the city`.

### Task 4: About

**Files:**
- Modify: `src/ui/city/about/map/HomeMap.css`, `src/ui/city/about/map/HomeMap.tsx`, `src/core/city/about/map/mapScene.ts`, `src/ui/city/about/pulse/Pulse.css`, `src/ui/city/about/pulse/Pulse.tsx`, `src/ui/city/about/AboutPage.css`
- Test: `tests/e2e/about-page.spec.ts`

**Interfaces:**
- Consumes: Task 2's `--grain-*` and `--mark`.
- Produces: nothing other tasks use.

- [ ] **Step 1: Write the failing test**

```ts
test('the year chart keeps its colours when the day turns to night', async ({ page }) => {
  await page.goto('/about');
  const chart = page.locator('.about__time canvas');
  await expect(chart).toBeVisible();
  const colour = () => page.locator('.about__time')
    .evaluate((el) => getComputedStyle(el).getPropertyValue('--grain').trim());
  const byDay = await colour();
  await page.getByRole('dialog').getByRole('slider', { name: 'Time of day' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-mood', 'dusk');
  expect(await colour()).toBe(byDay);
  const outside = () => page.locator('.about').evaluate((el) => getComputedStyle(el).getPropertyValue('--grain').trim());
  expect(await outside()).toBe(byDay); // dusk wears the dark version everywhere
});
```

- [ ] **Step 2: Run it.** If Task 2 already makes it pass, note that in the ledger: it then guards what Task 2 did. Prove it by removing the `.about .sign` grain rule once and watching it fail.
- [ ] **Step 3: The map.** Land `#3f8f8f`, far `#17454a`, state `#2f7a7c`, border `#06262a`; by day `#5fa8a4`, `#a9cdc9`, `#2c7f80`, `#0f4d52`. Home is `--mark`. The hemisphere light's night ground goes from violet to `#1d3440`. Its labels are small signs: `--sign-glass`, cream, Federo at 18 px or Plex Sans below that.
- [ ] **Step 4: The chart.** Drop anything in `Pulse.tsx` that depends on day or night, if there is any. The marked month is gold.
- [ ] **Step 5: Run** `about-page`, `about-hours`, and `contrast` for `/about`. Expected: PASS. Look at all three places on the map by day and by night.
- [ ] **Step 6: Commit** `feat(city): the About page's map and year in the Herald's teal`.

### Task 5: Experience and Skills

**Files:**
- Modify: `src/ui/city/about/Roles.tsx`, `src/ui/city/about/Roles.css`, `src/ui/city/about/AboutPage.css` (figures), `src/ui/city/about/AboutPage.tsx`, `src/ui/city/about/helix/SkillStrands.tsx`, `src/ui/city/about/helix/SkillStrands.css`, `src/core/city/about/helix/renderer.ts`
- Test: `tests/unit/core/city/skillHues.test.ts`, `tests/e2e/about-page.spec.ts`

**Interfaces:**
- Consumes: `HUES`, `css` from `halcyon/city/marks/billboard-plan`; `SKILL_HUES` from `marks/skill-hues`.
- Produces: `Look` in `renderer.ts` gains `marks: RGB[]`, a colour for each category; `markOf(look: Look, category: number): RGB` returns it, or `look.mark` for −1. `Look.day` goes.

- [ ] **Step 1: Write the failing unit tests**

```ts
it('gives a chosen category its own colour, and gold to a single skill', () => {
  const look = { mark: [238, 191, 98], marks: [[1, 2, 3], [4, 5, 6]] } as unknown as Look;
  expect(markOf(look, 1)).toEqual([4, 5, 6]);
  expect(markOf(look, -1)).toEqual([238, 191, 98]);
  expect(markOf(look, 9)).toEqual([238, 191, 98]); // more categories than colours
});
it('has the helix and the tree in the same order', () => {
  const file = JSON.parse(readFileSync('src/content/skills/skills.json', 'utf8'));
  expect(file.groups).toHaveLength(SKILL_HUES.length);
});
```

- [ ] **Step 2: Run them.** `npx vitest run tests/unit/core/city/skillHues.test.ts`. Expected: FAIL, no `markOf`.
- [ ] **Step 3: The helix.** Set the shader's `LIME` uniform from `markOf(look, s.category)` on each draw, not once; the 2D drawing uses `markOf` where it uses `look.mark`. Remove `Look.day` and the `night` uniform's day branch (it is always 1). `SkillStrands` passes `marks` from `SKILL_HUES`, and sets `--mark` on its root to the chosen category's `css()` colour so the names, the picker's segment and its title follow. `AboutPage` no longer remounts it with the theme.
- [ ] **Step 4: Write the failing browser test**

```ts
test('a chosen category lights in its colour on the tree; each role has its billboard colour', async ({ page }) => {
  await page.goto('/skills');
  const helix = page.locator('.skill-strands');
  await helix.getByRole('button').nth(1).click();
  await expect(helix.locator('.picker__named')).toHaveCSS('color', 'rgb(255, 156, 72)'); // css() of the first hue
  await page.goto('/experience');
  const tones = await page.locator('.roles ol > li').evaluateAll((els) => els.map((e) => e.style.getPropertyValue('--tone')));
  expect(new Set(tones).size).toBe(3);
});
```

  Compute the first colour with `css(SKILL_HUES[0])` before writing it in, and use that value.

- [ ] **Step 5: The roles.** `Roles.tsx` sets `--tone: css(HUES[i % HUES.length])` on each `li` and each `.tower__floor`. The title of the role being read, its bullets and dates, and the lit room, lamp and drawing take `--tone`; the others stay quiet. Walls and lines cream at 50%. The lift is gold and no longer changes colour by day.
- [ ] **Step 6: The figures** stand outside a plate: gold dots at dusk and by night, `--sign-accent` bronze by day, in Federo at 400. The three must still fit side by side at 860 px.
- [ ] **Step 7: Run** both test files, `city-nav -g role`, and `contrast` with `/experience` and `/skills` added to its list of pages. Expected: PASS. Check the 2D helix by opening the page with WebGL off (`--disable-webgl --disable-webgl2`).
- [ ] **Step 8: Commit** `feat(city): roles and skills in their colours from the billboard and the tree`.

### Task 6: Projects and a project's page

**Files:**
- Modify: `src/ui/city/projects/ProjectsPage.css`, `src/ui/city/projects/ProjectsPage.tsx`, `src/ui/city/projects/WallView.tsx`, `src/ui/city/projects/Grid.tsx`, `src/ui/city/showcase/tokens.css`, `src/ui/city/showcase/components/ProjectPage.module.css`, `src/ui/city/showcase/components/ProjectPage.tsx`
- Test: `tests/e2e/projects.spec.ts`

**Interfaces:**
- Consumes: `Sign`, `SignAction` (`back`, `tone`).
- Produces: nothing other tasks use.

- [ ] **Step 1: Write the failing test**

```ts
test("a project's page and the wall use the city's signs", async ({ page }) => {
  await page.goto('/projects');
  await expect(page.locator('.wall').getByRole('link', { name: 'Open project' })).toHaveClass(/sign-action/);
  await expect(page.locator('.wall').getByRole('button', { name: 'Next project' })).toHaveClass(/sign-action/);
  await page.goto('/projects/six-layer-ecu');
  const project = page.getByRole('dialog');
  await expect(project.locator('h1')).toHaveCSS('font-family', /Federo/);
  await expect(project.getByRole('button', { name: 'Back' })).toHaveClass(/sign-action/);
  await expect(project.locator('.sign')).not.toHaveCount(0); // the results
});
```

- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: The wall.** Its two arrows and "Open project" become `SignAction`s toned with the front project's `accent`; the hidden list of names and the arrows' `disabled` stay as they are. Fields and Wall / Grid keep their radio inputs; their labels are drawn as small signs, filled at 24% when checked. The screens do not change. The grid's cards are `Sign`s toned with their project's colour.
- [ ] **Step 4: A project's page.** In `tokens.css`: `--page` `#061418`, day `#efe9dd`; `--text` cream, day `#16202a`; `--tint` and `--shade` to match; `--font-sans` is IBM Plex Sans, with Federo for `h1`, `h2`, the values and "next". `fonts.css` (Geist) is no longer imported; delete it and the two font files only if a search of `src` and `public` finds no other use. Each result is a `Sign` toned with the project's colour. Back, Previous, Next and the link are `SignAction`s with their accessible names unchanged. The bar is `--sign-glass`.
- [ ] **Step 5: Run** all of `projects.spec`, `city-nav -g project`, `contrast -g projects`, `a11y`, `responsive`, and `city-scene -g "projects plate"`, which checks that focus comes back. Expected: PASS. Look at all five projects by day and by night: each colour has to be readable on stone.
- [ ] **Step 6: Commit** `feat(city): the projects and their pages in the city's signs`.

### Task 7: Contact, and the whole check

**Files:**
- Modify: `src/ui/city/contact/ContactPage.tsx`, `src/ui/city/contact/ContactPage.css`, `src/core/city/contact/mast.ts`, `src/ui/city/ui/ContactForm.tsx`, `src/ui/layout/CityLayout.astro` (fonts), `docs/PROGRESS.md`
- Test: `tests/e2e/city-nav.spec.ts`, `tests/e2e/contact.spec.ts`

**Interfaces:**
- Consumes: `ContactForm`'s `button`.
- Produces: `ContactForm` always draws the sign; its `button` property and the liquid branch go.

- [ ] **Step 1: Change the test:** in Task 2's test the liquid count is 0 on every page. Run it. Expected: FAIL on `/contact`.
- [ ] **Step 2: The form** is a `Sign`, with the sign button. `liquid.ts`, `Action.tsx` and `Action.css` stay in the repository, as the owner was told; remove only what is imported and unused.
- [ ] **Step 3: The mast.** It stands outside a plate. Lamps lit `#eebf62` (day `#b9822c`), halo gold, beams and beacon `#ffb347`, a refused field `#ff6b5e`. Night light from violet to `0x9fc4d8` over `0x10222a`.
- [ ] **Step 4: Fonts.** Remove the Chakra Petch weights nothing uses any more, after a search of `src`: the lab, the plain page and Open Graph pictures may still need one.
- [ ] **Step 5: Tidy.** Search for `#7df3ff`, `#19f0ff`, `#ff2bd6`, `#b6ff3a`, `#a98cff` and the old plate colours under `src/ui/city` and `src/core/city` outside `halcyon/`. Each hit is removed, or named in the ledger with its reason (the lab and the matrix and liquid code keep theirs).
- [ ] **Step 6: Look at** every page and the open menu on a real graphics card: 360, 768, 1280 and 1920 px, by day, at dusk and by night. Compare with the spec page by page.
- [ ] **Step 7: Run everything:** the verify parts, then the browser tests on chromium and pixel-7, `city-scene` apart from the rest. Then firefox and webkit for `city-nav`, `projects`, `contact` and `about-page`, as far as this computer can start them; say which could not run. Expected: PASS.
- [ ] **Step 8: Update** PROGRESS and commit `feat(city): the contact page in the city's signs`.
