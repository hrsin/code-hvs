# Halcyon's Home Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** What the home page puts over the 3D city looks like the city's own signs, repeats nothing the city already shows, and stands clear of what each view is about.

**Architecture:** A `Sign` plate and `SignAction` button in `src/ui/city/ui/sign/` replace the glass cards and dot-matrix buttons on the home page. New `--sign-*` properties are mapped onto the overlay's existing ones inside `.ui`, so the detail pages and the menu, which stand outside `.ui`, do not change. The scene reports one rectangle a frame (`spot`), and a three-free core module turns it into a plate's place.

**Tech Stack:** Astro, React, TypeScript strict, three.js 0.188 (WebGPU build), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-25-halcyon-page-design.md`

## Global Constraints

- Work in `D:/explore/code-hvs-halcyon` on `feat/halcyon-city`. `CLAUDE.md` applies: a PROGRESS entry before and after each task, `npm run verify` before each commit, no new dependency.
- Colours, durations and font sizes are custom properties; new ones go in `src/ui/city/styles.css`. Starting values: gold `#eebf62`, brass `#b9822c`, cream `#f7f4ee`, glass `#061418`.
- Federo for headings, names and button words: weight 400 only, never under 18 px. IBM Plex Sans for body, IBM Plex Mono for dates and labels.
- Contrast: 4.5:1 for body text, 3:1 for large text and controls, by day, at dusk and by night. If a colour fails, change the colour, not the test.
- Every control has hover, focus-visible, pressed, disabled and busy states. Reduced motion: no sway, no transitions.
- Files stay under about 250 lines. `src/core/**` imports nothing from `src/ui/**`; only files under `halcyon/` import three.
- Detail pages, menu, camera paths, models and the city's signs do not change. No new facts: button and label words are the only new copy, and they are given here.
- Browser tests run against a build. Build once, start one server (`npm run build`, then `npm run preview -- --port 4322`), and let the test commands reuse it. Rebuild after every source change, or the old page is tested.

## Review Focus

1. "Next" pressed several times quickly: the number, name, colour and link all end on the panel that ends in front. (Task 4)
2. The graphics context is lost while a plate stands at a reported place: the plate returns to the normal page flow. (Task 4)
3. The window is resized or a phone is turned: plates follow and stay wholly on screen. (Task 4)
4. A visitor types in the form while the camera sways: the form does not move. (Task 5)
5. A short window (1280 × 600): the whole form, "Transmit" included, can be reached by scrolling inside the pane. (Task 5)

## File map

| File | Responsibility |
| --- | --- |
| `src/ui/city/ui/sign/Sign.tsx`, `sign.css` | The plate: material, lines, cut corners |
| `src/ui/city/ui/sign/SignAction.tsx` | Link or button drawn as an enamel sign |
| `src/ui/city/hero.css` | The arrival's words, moved out of `styles.css` |
| `src/ui/city/ui/ProjectPlate.tsx`, `ProjectPlate.css` | The slim plate under the front panel |
| `src/ui/city/ui/usePlace.ts` | Puts an element where the scene says, each frame |
| `src/core/city/place.ts` | From a reported rectangle to a place on the page. No three |
| `src/core/city/halcyon/engine/spots.ts` | From the camera to a reported rectangle |
| `src/core/city/halcyon/city/marks/skill-hues.ts` | The categories' colours, for the tree and the page |

---

### Task 1: The sign plate, its buttons, and the controls around the sections

**Files:**
- Create: `src/ui/city/ui/sign/Sign.tsx`, `src/ui/city/ui/sign/SignAction.tsx`, `src/ui/city/ui/sign/sign.css`
- Modify: `src/ui/city/styles.css`, `src/ui/city/live.css`, `src/ui/city/ui/Sections.tsx`, `src/ui/city/ui/RoleCards.tsx`, `src/ui/city/ui/SkySwitch.css`, `src/ui/city/ui/play/play.css`, `src/ui/layout/CityLayout.astro`, `docs/DECISIONS.md`
- Test: `tests/e2e/city-nav.spec.ts`, `tests/e2e/contrast.spec.ts`

**Interfaces:**
- Consumes: `follow(href, engine)`, `plainClick(e)` from `ui/pages.ts`; `useEngine()` from `ui/scene.ts`.
- Produces:
  - `Sign(props: { tone?: string; className?: string; children: ReactNode } & HTMLAttributes<HTMLDivElement>)`: a `div.sign`; `tone` sets `--tone`, which is gold without it.
  - `SignAction(props: { label: string; name?: string; tone?: string; quiet?: boolean } & ({ href: string } | { onClick(): void; disabled?: boolean; busy?: boolean }))`: an `a.sign-action` or `button.sign-action`. `name` is the accessible name when it says more than `label`; it must contain `label`.
  - CSS properties `--sign-gold`, `--sign-brass`, `--sign-cream`, `--sign-glass`, `--sign-line`, `--sign-accent`, `--sign-face`.

- [ ] **Step 1: Write the failing test** in `city-nav.spec.ts`

```ts
test("the home page's buttons are signs in the city's lettering", async ({ page }) => {
  await page.goto('/');
  const about = page.locator('#hero').getByRole('link', { name: 'About me' });
  await expect(about).toHaveClass(/sign-action/);
  await expect(about).toHaveCSS('font-family', /Federo/);
  await expect(page.locator('.ui .keyed')).toHaveCount(0);
  await about.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/about$/);
  // the detail pages keep their own look for now
  await expect(page.locator('.about h1').first()).not.toHaveCSS('font-family', /Federo/);
});
```

- [ ] **Step 2: Run it.** `E2E_PROJECTS=chromium npx playwright test city-nav -g "buttons are signs"`. Expected: FAIL, class is `keyed action`.
- [ ] **Step 3: Add the properties** to `:root` in `styles.css`, with the four starting values, `--sign-face: 'Federo', serif` and `--sign-line` (brass by day; gold at dusk and by night). `--sign-accent` is for accents standing straight on the scene: gold, and `#7a4f12` by day. Then, on `.ui, .loader`, map `--display` to `--sign-face` and `--cyan`, `--magenta`, `--amber`, `--lime` and `--print` to `--sign-accent`. Give the day overrides that set those names inside `.ui` the same mapping, or they win.
- [ ] **Step 4: Build `Sign` and `sign.css`.** The element sets `--paper: var(--sign-cream)` with its 70, 50 and 30 steps, `--field`, `--line` and `color-scheme: dark`, so its contents are light on dark in every mood. Two `::before`/`::after` layers draw the outer line and, 5 px inside, the second. Cut the top left and bottom right corners by 14 px with `clip-path` on those layers, never on the element, because that would clip focus rings; draw each diagonal with a `linear-gradient(135deg, …)` in the cut corner.
- [ ] **Step 5: Build `SignAction`.** Links go through `plainClick` and `follow`, as in `MatrixAction`. Hover: line and word brighten to `--tone`. Focus-visible: 2 px outline, 3 px away. Pressed: 1 px down. Busy sets `aria-disabled` and dims. Minimum height 44 px. `quiet` drops the plate and keeps an underline.
- [ ] **Step 6: Use them.** Replace every `MatrixAction` and `FlyKey`'s `MatrixKey` in `Sections.tsx` and `RoleCards.tsx`. Replace `Glass` with `Sign className="panel__glass"` carrying `data-ui data-scrolls`; the class stays because `responsive.spec.ts` checks it for cut-off content. Remove `Beam`, `.grip`, `draggable` and `.panel__glass`'s old look. Delete `core/city/card/drag.ts` and its test only if `grep -rn "card/drag" src tests` finds no other use. `MatrixAction.tsx`, `MatrixKey.tsx` and `Beam.tsx` stay.
- [ ] **Step 7: Restyle the controls:** name plate, rail, tip, note, status line, day switch frame, "Fly the city", "Photo" and the two play panels, with the same lines and lettering. Places, sizes of targets and behaviour do not change. Under 18 px use Plex Mono, not Federo.
- [ ] **Step 8: Preload the right face.** On the home route `CityLayout.astro` preloads `@fontsource/federo/files/federo-latin-400-normal.woff2` in place of Chakra Petch.
- [ ] **Step 9: Record ADR-099** in `DECISIONS.md`: the approach, the alternatives from the spec, the four calls the owner approved, and that ADR-082 and ADR-094's matrix key no longer applies to the home page.
- [ ] **Step 10: Run** the new test, then `npx playwright test contrast a11y responsive city-nav`. Expected: PASS. Then `npm run verify`.
- [ ] **Step 11: Commit** `feat(city): signs in place of glass cards and matrix keys (ADR-099)`.

### Task 2: Arrival

**Files:**
- Create: `src/ui/city/hero.css` (the hero rules move here from `styles.css`)
- Modify: `src/ui/city/type/HeroName.tsx`, `src/ui/city/styles.css`, `src/ui/city/live.css`, `src/ui/layout/CityLayout.astro` (import)
- Test: `tests/e2e/city-scene.spec.ts`

**Interfaces:**
- Consumes: Task 1's properties.
- Produces: `HeroName({ name, play })`, unchanged from outside.

- [ ] **Step 1: Write the failing test.** The Herald's wing begins at 58% of the width.

```ts
for (const [width, height] of [[1280, 800], [1920, 1080]] as const)
  test(`the name stands clear of the statue at ${width}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height });
    await page.goto('/?quality=low');
    const words = page.locator('.hero__word');
    await expect(words).toHaveCount(2);
    const boxes = await words.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
    expect(boxes[1].top).toBeGreaterThan(boxes[0].top); // two lines
    for (const b of boxes) expect(b.right).toBeLessThan(width * 0.57);
  });
```

- [ ] **Step 2: Run it.** `E2E_PROJECTS=chromium npx playwright test city-scene -g "clear of the statue"`. Expected: FAIL, right edge near 83%.
- [ ] **Step 3: Set the name** in Federo 400 as written, not in capitals, one word to a line, `font-size: clamp(44px, 6.4vw, 124px)`, `max-width: 45vw`; under 760 px or in portrait `min(56px, 13vw)` and no `max-width`. Lower the factor if the test fails. Remove the outlined word and `HeroName`'s pointer light; keep the printing.
- [ ] **Step 4: Set the rest.** The role line uses `--sign-accent`, 18 px or more, no glow. Cut the haze down to the words' own area on wide screens. The scroll hint keeps its words.
- [ ] **Step 5: Run** the new test and `contrast`. Expected: PASS. Look at the page by day, at dusk and by night at 360, 768, 1280 and 1920 px. Then `npm run verify`.
- [ ] **Step 6: Commit** `feat(city): the name in the city's lettering, clear of the Herald`.

### Task 3: Experience and Skills

**Files:**
- Create: `src/core/city/halcyon/city/marks/skill-hues.ts`
- Modify: `src/core/city/halcyon/city/marks/skills.ts`, `src/ui/city/ui/Sections.tsx`, `src/ui/city/ui/SkillPicks.tsx`, `src/ui/city/ui/RoleCards.tsx`, `src/ui/city/ui/RoleCards.css`, `src/ui/city/live.css`
- Test: `tests/unit/core/city/skillHues.test.ts`, `tests/e2e/city-nav.spec.ts`, `tests/e2e/city-scene.spec.ts`

**Interfaces:**
- Consumes: `Sign`, `SignAction`; `css(c: P3): string` from `marks/billboard-plan.ts`, which imports only types.
- Produces: `SKILL_HUES: readonly P3[]`; `Head` in `Sections.tsx` takes `quiet?: boolean`, which keeps it for screen readers only.

- [ ] **Step 1: Write the failing unit test**

```ts
it('has a colour for every category, and brings no three.js', () => {
  expect(SKILL_HUES).toHaveLength(5);
  expect(new Set(SKILL_HUES.map(css)).size).toBe(SKILL_HUES.length);
  expect(readFileSync('src/core/city/halcyon/city/marks/skill-hues.ts', 'utf8')).not.toMatch(
    /import (?!type)/,
  );
});
```

- [ ] **Step 2: Run it.** `npx vitest run tests/unit/core/city/skillHues.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Move** `HUES` out of `skills.ts` as `SKILL_HUES`, values unchanged, and import it there. Run again. Expected: PASS.
- [ ] **Step 4: Change the browser tests first.** In `city-nav.spec.ts` the experience button becomes `{ name: 'Full history' }`; the `.role` count, text and spacing tests stay as they are. In `city-scene.spec.ts`, on arriving at `#skills`, add:

```ts
await expect(page.locator('#skills h2')).toHaveClass(/visually-hidden/);
await expect(page.locator('#skills').getByRole('heading', { level: 2 })).toHaveText('Skills and tools.');
await expect(page.locator('#skills').getByRole('link', { name: 'All skills' })).toBeVisible();
```

- [ ] **Step 5: Experience.** With the city running, `Head` is quiet. Wide: one `Sign`, bottom left, with the sentence `copy.panels.experience` and "Full history" (`/experience`). Narrow, and without 3D: one `Sign` holding the three roles as rows 8 px or more apart, then the button. Without 3D the heading shows and the sentence is not repeated.
- [ ] **Step 6: Skills.** With the city running on a wide screen, `Head` is quiet. `SkillPicks` renders one small sign to a category in `css(SKILL_HUES[i])`, "All" in gold, with `aria-pressed` as now and the chosen one filled at 22%; then "All skills" (`/skills`), quiet. The row wraps rather than overflows. The narrow and flat versions keep the list in a `Sign`.
- [ ] **Step 7: Run** `city-nav`, `city-scene -g "flying|goes to a section"`, `contrast`, `a11y`. Expected: PASS. Then `npm run verify`.
- [ ] **Step 8: Commit** `feat(city): Experience and Skills say only what the city does not`.

### Task 4: The scene says where things are, and Projects uses it

**Files:**
- Create: `src/core/city/place.ts`, `src/core/city/halcyon/engine/spots.ts`, `src/ui/city/ui/usePlace.ts`, `src/ui/city/ui/ProjectPlate.tsx`, `src/ui/city/ui/ProjectPlate.css`
- Modify: `src/core/city/halcyon/scene-types.ts`, `src/core/city/halcyon/scene.ts`, `src/core/city/halcyon/port/live.ts`, `src/ui/city/ui/Sections.tsx`, `src/ui/city/live.css`
- Test: `tests/unit/core/city/place.test.ts`, `tests/unit/core/city/spots.test.ts`, `tests/e2e/city-scene.spec.ts`

**Interfaces:**
- Consumes: `Sign`, `SignAction`, `useFront(): number`, `engine.projects.step(by)`, `PROJECTS[i].accent`.
- Produces:
  - in `place.ts`: `interface Spot { x: number; y: number; w: number; h: number }` in page pixels; `interface View { w: number; h: number; tab: number }`; `platePlace(spot: Spot, size: { w: number; h: number }, view: View): { left: number; top: number }`; `EDGE = 12`.
  - in `spots.ts`: `spotOf(section: number, cam: PerspectiveCamera, w: number, h: number): Spot | null`.
  - `FrameInfo.spot?: Spot | null` in both `scene-types.ts` and `port/live.ts`.
  - `usePlace(el: RefObject<HTMLElement | null>, at: number, put: (spot: Spot, el: HTMLElement) => void, held?: () => boolean): void`.

What `spot` means. **Projects** (section 2): `x` and `w` are the front panel's sides, `y` its foot, and `y + h` the floor just before the turntable. **Contact** (section 4): the space between two window bars. Null anywhere else, in flight, and when a point is behind the camera.

- [ ] **Step 1: Write the failing unit tests**

```ts
// place.test.ts
const view = { w: 1440, h: 900, tab: 58 };
it('centres a plate under the panel, on the floor', () =>
  expect(platePlace({ x: 880, y: 400, w: 240, h: 370 }, { w: 400, h: 80 }, view)).toEqual({ left: 800, top: 770 }));
it('stays on the page and off the menu tab', () => {
  expect(platePlace({ x: 1300, y: 800, w: 240, h: 300 }, { w: 400, h: 80 }, view)).toEqual({ left: 982, top: 808 });
  expect(platePlace({ x: -300, y: -90, w: 100, h: 20 }, { w: 400, h: 80 }, view)).toEqual({ left: 12, top: 12 });
});
it('starts at the edge when the plate is wider than the page', () =>
  expect(platePlace({ x: 0, y: 0, w: 100, h: 0 }, { w: 500, h: 80 }, { w: 360, h: 740, tab: 40 }).left).toBe(12));

// spots.test.ts: a camera 9 m before the turntable, on the side away from the front panel, looking at the panel
it('puts the floor below the foot of the front panel', () => {
  const s = spotOf(2, cam, 1440, 900)!;
  expect(s.w).toBeGreaterThan(0);
  expect(s.h).toBeGreaterThan(0);
  expect(s.x + s.w / 2).toBeCloseTo(720, 0);
});
it('reports nothing elsewhere, or behind the camera', () => {
  expect(spotOf(1, cam, 1440, 900)).toBeNull();
  cam.rotateY(Math.PI);
  cam.updateMatrixWorld();
  expect(spotOf(2, cam, 1440, 900)).toBeNull();
});
```

- [ ] **Step 2: Run them.** `npx vitest run tests/unit/core/city/place.test.ts tests/unit/core/city/spots.test.ts`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement both modules.** `spotOf` projects world points as `Picker.update` does. The front panel is at angle `eye = atan2(6.6, -4.6)`, distance `DECK.arc` from `DECK.at`, half width 1.35, foot at `PANEL - 1.7`; export `eye` from `marks/deck/plan.ts` as `FRONT` and use it in `deck.ts` too. The floor point is 3.6 m from the turntable's middle in the opposite direction, at floor height. The window bars are at local x −2.9 and −0.35, z −4.46, height 0 to 6.4, from the room's origin (−310, 468, −245.5); export them from `marks/room/shell.ts` as `PANE` and use it in `windowWall`. Run again. Expected: PASS.
- [ ] **Step 4: Report it.** In `route` in `scene.ts`, after `rig.apply`, call `cam.updateMatrixWorld()` and pass `spot: pose.reading > 0 ? spotOf(pose.section, cam, innerWidth, innerHeight) : null`; `port/live.ts` hands it on. No objects are made for sections without a spot.
- [ ] **Step 5: Write the failing browser test**

```ts
for (const [width, height] of [[1280, 800], [1920, 1080]] as const)
  test(`the projects plate stands under the front panel at ${width}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height });
    await page.goto('/?quality=low#projects');
    const section = page.locator('#projects');
    await expect(section).toHaveAttribute('data-on', 'true', { timeout: 90_000 });
    const plate = section.locator('.project-plate');
    const foot = () => section.evaluate((el) => parseFloat(el.style.getPropertyValue('--spot-y')));
    await expect.poll(async () => (await plate.boundingBox())!.y - (await foot())).toBeGreaterThan(0);
    await expect(section.locator('.demo')).toHaveCount(0);

    // Review Focus 1: pressed quickly, everything ends on the same project
    const next = section.getByRole('button', { name: 'Next project' });
    await next.evaluate((b) => [1, 2, 3].forEach(() => (b as HTMLElement).click()));
    await expect(plate).toContainText('4 of 5', { timeout: 60_000 });
    const open = section.getByRole('link', { name: /^Open project/ });
    await expect(open).toHaveAttribute('href', `/projects/${await plate.getAttribute('data-project')}`);
    await expect(section.getByRole('status')).not.toBeEmpty();

    // Review Focus 3: it follows the window
    await page.setViewportSize({ width: 900, height: 600 });
    await expect.poll(async () => {
      const b = (await plate.boundingBox())!;
      return b.x >= 0 && b.x + b.width <= 900 && b.y + b.height <= 600;
    }).toBe(true);
  });
```

  In "a lost graphics context leaves a readable page" add, for Review Focus 2: open `/?quality=low#projects`, and after the loss expect `#projects .cards` to be visible and `#projects` to have no `--spot-y`.

- [ ] **Step 6: Run them.** `E2E_PROJECTS=chromium npx playwright test city-scene -g "projects plate|lost graphics"`. Expected: FAIL, no `.project-plate`.
- [ ] **Step 7: Build `usePlace`.** On each scene frame, when `f.active === at`, `f.spot` is set and `held?.()` is not true, set `--spot-x`, `--spot-y`, `--spot-w` and `--spot-h` on the section and call `put`. With no spot it does nothing, so a plate keeps its last place while it fades. Measure the plate with a `ResizeObserver`, not every frame. On unmount remove what it set.
- [ ] **Step 8: Build `ProjectPlate`.** One `Sign` toned with the front project's `accent`, `data-project` its id: previous (`aria-label` "Previous project"), `N of M`, next ("Next project"), "Open project" (`name`: `Open project: <title>`), and "All projects" (`/projects`), quiet. The number, tone and link come from `useFront()`. A visually hidden `role="status"` gives name, text and result after a press here, and stays unchanged when the arc turns by itself. Visually hidden too: the quiet heading and a plain list of all five projects without links.
- [ ] **Step 9: Choose in `ProjectsPanel`.** No 3D: the cards, as now. Engine not there yet: `ProjectDemo`, as now, so its test stays. Engine there, on any width: `ProjectPlate`. Delete `live.css`'s rules for `#projects .panel__head`. The pointer outside the plate has to reach the city's panels.
- [ ] **Step 10: Run** Step 5's tests, `city-scene -g "numbers choose|touch device"`, `a11y` and `contrast`. Expected: PASS. Look at it on a real graphics card at 1280, 1920 and 390 px: no panel and no part of the car covered. Then `npm run verify`.
- [ ] **Step 11: Commit** `feat(city): a plate under the front project, placed by the scene`.

### Task 5: Contact

**Files:**
- Modify: `src/core/city/place.ts`, `src/ui/city/ui/Sections.tsx`, `src/ui/city/ui/ContactForm.tsx`, `src/ui/city/ui/sign/sign.css`, `src/ui/city/live.css`
- Test: `tests/unit/core/city/place.test.ts`, `tests/e2e/city-scene.spec.ts`

**Interfaces:**
- Consumes: `Spot`, `View`, `usePlace`, `Sign`.
- Produces: `panePlace(spot: Spot, view: View): { left: number; width: number }`; `ContactForm` takes `button?: 'liquid' | 'sign'`, `'liquid'` without it, so the contact page keeps its button.

The space between the bars is about 340 px at 1440 but 302 px at 1280, under the spec's 320 px. So that a common laptop size keeps the idea, the narrow case keeps the pane's right edge on the right-hand bar and lets it reach over the left one, 340 px wide. That still leaves the Herald and most of the desk clear.

- [ ] **Step 1: Write the failing unit test**

```ts
it('fits the pane between the bars, 12 px from each', () =>
  expect(panePlace({ x: 416, y: 0, w: 340, h: 900 }, view)).toEqual({ left: 428, width: 316 }));
it('reaches over the left bar where the space is under 320 px', () =>
  expect(panePlace({ x: 370, y: 0, w: 302, h: 800 }, { w: 1280, h: 800, tab: 58 })).toEqual({ left: 320, width: 340 }));
it('never grows wider than a form should be', () =>
  expect(panePlace({ x: 740, y: 0, w: 605, h: 1440 }, { w: 2560, h: 1440, tab: 58 })).toEqual({ left: 853, width: 480 }));
```

  In the last case the pane keeps its right edge 12 px from the bar: 740 + 605 − 12 − 480.

- [ ] **Step 2: Run it.** `npx vitest run tests/unit/core/city/place.test.ts`. Expected: FAIL, `panePlace` is not exported. Implement it, never left of `EDGE`, and run again. Expected: PASS.
- [ ] **Step 3: Write the failing browser test**

```ts
test('the form hangs in the window, holds still while in use, and can all be reached', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto('/?quality=low#contact');
  const section = page.locator('#contact');
  await expect(section).toHaveAttribute('data-on', 'true', { timeout: 90_000 });
  const pane = section.locator('.panel__glass');
  await section.locator('[name=name]').focus();
  const before = await pane.boundingBox();
  await page.mouse.move(1200, 100); // the camera leans after the pointer
  await page.waitForTimeout(3000);
  expect(await pane.boundingBox()).toEqual(before);
  await section.locator('[name=name]').fill('Ada');
  await section.locator('[name=email]').fill('ada@example.com');
  await section.locator('[name=subject]').selectOption({ index: 1 });
  await section.locator('[name=message]').fill('A question about a role on your team.');
  const send = section.getByRole('button', { name: 'Transmit' });
  await send.scrollIntoViewIfNeeded();
  await expect(send).toBeInViewport({ ratio: 1 });
  await send.click();
  await expect(section.locator('.form__status')).toHaveAttribute('data-phase', 'sent', { timeout: 30_000 });
});
```

- [ ] **Step 4: Run it.** `E2E_PROJECTS=chromium npx playwright test city-scene -g "hangs in the window"`. Expected: FAIL.
- [ ] **Step 5: Place the pane.** Heading, email address, form and links go inside one `Sign`. On wide screens with the city running, `usePlace` applies `panePlace`, held while the pane contains `document.activeElement`. Top is `max(84px, 11vh)`, and `max-height` leaves 24 px below; past that it scrolls inside. Without a spot it uses the present left column; under 760 px or in portrait, the plate along the bottom, as now. `form__pair` takes `minmax(130px, 1fr)` inside a sign, so name and email stay side by side.
- [ ] **Step 6: The button.** `button="sign"` renders the same submit button as a sign with the words from `BUTTON` as real text, no canvas, and skips the `liquid` effect. Fields, errors and status use the sign's colours; an error is told by its words and `aria-invalid`, not by colour alone.
- [ ] **Step 7: Run** the new test, `contact`, `contrast`, `a11y` and `responsive`. Expected: PASS. Then `npm run verify`.
- [ ] **Step 8: Commit** `feat(city): the contact form as a pane in the window`.

### Task 6: Light, sway, and the whole check

**Files:**
- Modify: `src/core/city/halcyon/camera/rig.ts`, `src/core/city/halcyon/scene-types.ts`, `src/core/city/halcyon/scene.ts`, `src/core/city/halcyon/port/live.ts`, `src/ui/city/App.tsx`, `src/ui/city/ui/sign/sign.css`, `src/ui/city/live.css`, `docs/SCENE.md`, `docs/PROGRESS.md`
- Test: `tests/unit/core/city/rig.test.ts`

**Interfaces:**
- Consumes: `FrameInfo.shift`, always 0 until now.
- Produces: `Rig.lean: number`, from −1 to 1: how far the camera has followed the pointer sideways; 0 when `calm`. The scene's `FrameInfo` gets `shift: number`, which `port/live.ts` passes on in place of its fixed 0.

- [ ] **Step 1: Write the failing unit test**

```ts
it('leans after the pointer, and not at all for less motion', () => {
  const rig = new Rig();
  rig.pointer(1, 0);
  for (let i = 0; i < 120; i++) rig.apply(cam, pose, i / 60, 1 / 60);
  expect(rig.lean).toBeGreaterThan(0.9);
  expect(rig.lean).toBeLessThanOrEqual(1);
  rig.calm = true;
  expect(rig.lean).toBe(0);
});
```

- [ ] **Step 2: Run it.** `npx vitest run tests/unit/core/city/rig.test.ts`. Expected: FAIL. Implement the getter from the smoothed pointer, clamped, and pass it through. Run again. Expected: PASS.
- [ ] **Step 3: Sway.** `App`'s `onFrame` sets `--sway` on `.ui` to `shift * -6` px. Only the Arrival, Experience and Skills plates use it, through `translate`; Projects and Contact already follow their spots. Nothing uses it under reduced motion or on narrow screens.
- [ ] **Step 4: Light.** By `data-mood`: day, the lines are brass without a glow; dusk, gold with a faint glow; night, gold with a stronger one, as on the billboard. Changes take 0.6 s, or none under reduced motion.
- [ ] **Step 5: Tidy.** Delete rules in `styles.css` and `live.css` that nothing uses any more. Before removing a class, search `src` and `tests` for it, since detail pages share the file.
- [ ] **Step 6: Look at every section** on a real graphics card: 360, 768, 1280 and 1920 px, by day, at dusk and by night. Check against the spec's goals: nothing said twice, and the Herald, billboard, panels, car and signs uncovered. Save the pictures outside the repository and show the owner before and after.
- [ ] **Step 7: Run everything.** `npm run verify`, then the browser tests on chromium and pixel-7 against one build, split with `--shard`. Two shards at a time at most: the 3D tests draw in software and starve each other. Expected: PASS.
- [ ] **Step 8: Update** `SCENE.md` (`spot`, `shift`) and `PROGRESS.md`: what is done, and the detail pages and menu as the next piece of work.
- [ ] **Step 9: Commit** `feat(city): signs take the light and the sway of the city`.
