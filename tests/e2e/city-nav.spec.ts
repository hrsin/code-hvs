/**
 * Moving around the public site without reloading: real addresses, titles, back and forward,
 * focus, and the old site's links.
 */
import { expect, heading as h1, test, type Page } from './fixtures';
import { trackErrors } from './helpers/integrity';

/** A mark that a full page load would wipe. */
const mark = (page: Page) =>
  page.evaluate(() => ((window as unknown as { __kept: boolean }).__kept = true));
const kept = (page: Page) =>
  page.evaluate(() => (window as unknown as { __kept?: boolean }).__kept === true);

test('the city, a page and a project open and close without a reload', async ({ page }) => {
  test.slow();
  const errors = trackErrors(page);
  await page.goto('/');
  await mark(page);
  await page.locator('#projects a[href="/projects"]').first().click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page).toHaveTitle(/ Projects · /);
  await expect(h1(page)).toHaveAccessibleName(/Things I’ve built/);

  await page.locator('.about a[href="/projects/six-layer-ecu"]').first().click();
  await expect(page).toHaveURL(/\/projects\/six-layer-ecu$/);
  await expect(page).toHaveTitle(/^Custom 6-Layer/);
  const project = page.getByRole('dialog', { name: /Custom 6-Layer/ });
  await expect(project).toBeVisible();

  await project.getByRole('button', { name: /^Next: / }).click();
  await expect(page).toHaveURL(/\/projects\/driverless-perception$/);
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/projects$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(h1(page)).toHaveAccessibleName('Harshvardhan Singh');
  await page.goForward();
  await expect(h1(page)).toHaveAccessibleName(/Things I’ve built/);
  expect(await kept(page)).toBe(true);
  expect(errors).toEqual([]);
});

test('a page opened by its address closes to the city', async ({ page }) => {
  await page.goto('/contact');
  await page.getByRole('button', { name: 'Back to the city' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(h1(page)).toHaveAccessibleName('Harshvardhan Singh');
});

test("the old site's addresses still open the right part", async ({ page }) => {
  for (const [path, what] of [
    ['/experience#bms', '#bms'],
    ['/skills', '#skills-page, [data-section="skills"], h2:has-text("good at")'],
    ['/#contact', '#contact form'],
  ] as const) {
    await page.goto(path);
    await expect(page.locator(what).first(), path).toBeInViewport();
  }
});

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

test('the menu is a keyboard-usable dialog of real links', async ({ page }) => {
  await page.goto('/');
  const toggle = page.locator('.metro__toggle');
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const menu = page.locator('.metro'); // the bar above the page has links of the same names
  await expect(menu.getByRole('link', { name: /^About/ }).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
  await toggle.click();
  await menu
    .getByRole('link', { name: /^Contact/ })
    .first()
    .click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test("the home page's buttons are signs", async ({ page }) => {
  await page.goto('/');
  const about = page.locator('#hero').getByRole('link', { name: 'About me' });
  await expect(about).toHaveClass(/sign-action/);
  await expect(about).toHaveCSS('font-family', /^"?Instrument Sans/);
  await expect(page.locator('.ui .keyed')).toHaveCount(0);
  await about.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/about$/);
});

test('the home page has its own lettering, in brass or in teal', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() =>
    [...document.fonts]
      .filter((f) => f.status === 'loaded')
      .map((f) => f.family.replaceAll('"', '')),
  );
  expect(loaded).toContain('Instrument Sans Variable');
  await expect(page.locator('.hero__tagline')).toHaveCSS('font-family', /^"?Instrument Sans/);
  const sign = page.locator('#hero .sign-action').first();
  const light = () => sign.evaluate((el) => getComputedStyle(el).getPropertyValue('--sign-gold'));
  expect(await light()).toBe('#eebf62');
  await page.evaluate(() => (document.documentElement.dataset.brand = 'teal'));
  expect(await light()).toBe('#8adfd6');
});

test('each section has its large headline, read as one line', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // their widths once they have opened
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  // the letters of the site, and not Vietnamese ones too
  const files = await page.evaluate(() =>
    performance.getEntriesByType('resource').flatMap((r) => /archivo[^/]*woff2/.exec(r.name) ?? []),
  );
  expect(new Set(files).size, files.join()).toBe(1);
  for (const [id, name] of [
    ['about', 'Three years, three roles, one team'],
    ['projects', 'Things I’ve built'],
    ['skills', 'Skills and tools'],
    ['contact', 'Say hello'],
  ] as const) {
    const title = page.locator(`#${id}`).getByRole('heading', { level: 2 });
    await expect(title, id).toHaveAccessibleName(name);
    await expect(title, id).toHaveCSS('font-family', /^"?Archivo/);
    // every line as wide as its column, or as tall as it may be: never wider
    const over = await title.evaluate((h) =>
      [...h.querySelectorAll<HTMLElement>('.headline__line')].map(
        (l) => l.offsetWidth - h.clientWidth,
      ),
    );
    expect(over.length, id).toBeGreaterThan(0);
    for (const o of over) expect(o, id).toBeLessThanOrEqual(1);
  }
  // the name too, in its capitals
  const name = await page.locator('#hero .headline').evaluate((h) => ({
    room: h.clientWidth,
    lines: [...h.querySelectorAll<HTMLElement>('.headline__line')].map((l) => l.offsetWidth),
  }));
  expect(Math.max(...name.lines)).toBeLessThanOrEqual(name.room + 1);
  expect(Math.max(...name.lines)).toBeGreaterThan(name.room * 0.9);
  const figures = page.locator('#about .figure');
  await expect(figures).toHaveCount(3); // newest role first, as on the billboard
  for (const [i, text] of [/^20x/, /^190\+/, /^40%/].entries())
    await expect(figures.nth(i).locator('dd .visually-hidden')).toHaveText(text);
});

test("a page's button makes one step in the history", async ({ page }) => {
  await page.goto('/projects');
  await page.getByRole('link', { name: 'Get to know me' }).click();
  await expect(page).toHaveURL(/\/about$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/projects$/);
});

test("the pages over the city wear the city's lettering and signs", async ({ page }) => {
  for (const path of ['/about', '/projects', '/contact']) {
    await page.goto(path);
    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('h1'), path).toHaveCSS('font-family', /Federo/);
    await expect(dialog.getByRole('button', { name: 'Back to the city' }), path).toHaveClass(
      /sign-action/,
    );
    await expect(page.locator('.about .action--liquid'), path).toHaveCount(0);
  }
  await page.goto('/about');
  // the time, the roles, the helix, the stories; not the map's own card, which comes once the map has loaded
  await expect(page.locator('.home-map__card')).toBeAttached();
  await expect(page.locator('.about .sign:not(.home-map__card)')).toHaveCount(4);
});

test('the experience section has a card for every role: title, team and dates', async ({
  page,
}) => {
  await page.goto('/#about');
  const roles = page.locator('#about .role');
  await expect(roles).toHaveCount(3);
  await expect(roles.first()).toHaveText(
    /^Lead, Embedded Systems & Driverless TeamMar 2025 — Sep 2026Orion Racing India$/,
  );
  // apart, not edge to edge
  const boxes = await roles.evaluateAll((els) =>
    els.map((el) => [(el as HTMLElement).offsetTop, (el as HTMLElement).offsetHeight] as const),
  );
  for (const [i, [top]] of boxes.entries())
    if (i) expect(top - boxes[i - 1]![0] - boxes[i - 1]![1]).toBeGreaterThanOrEqual(8);
});

test('the experience button opens the experience page, not what stands behind it', async ({
  page,
}) => {
  await page.goto('/#about');
  await page.getByRole('button', { name: 'Decline' }).click(); // on a phone the question lies over it
  await page.locator('#about').getByRole('link', { name: 'Full history' }).click();
  await expect(page).toHaveURL(/\/experience$/);
});

test('a role tells the whole of its work, behind a button on phones', async ({
  page,
  isMobile,
}) => {
  await page.goto('/experience');
  const bms = page.locator('.about .roles #bms');
  const work = bms.getByText(/Tkinter GUI/);
  if (isMobile) {
    await expect(work).toBeHidden();
    const more = bms.getByRole('button', { name: 'What I did as Senior BMS Firmware Engineer' });
    await more.click();
    await expect(more).toHaveAttribute('aria-expanded', 'true');
  }
  await expect(work).toBeVisible();
});

test('the home cards keep their shape after a visit to the experience page', async ({ page }) => {
  // that page's styles stay loaded, and once stretched the cards to the height of its roles
  await page.goto('/experience');
  await expect(page.locator('.about .roles li').first()).toBeAttached();
  await page.getByRole('button', { name: 'Back to the city' }).click();
  await expect(page).toHaveURL(/\/(#.*)?$/);
  const heights = await page
    .locator('#about .role')
    .evaluateAll((els) => els.map((el) => (el as HTMLElement).offsetHeight));
  expect(heights).toHaveLength(3);
  expect(Math.max(...heights)).toBeLessThan(150);
});

test('the menu is on every page, and Escape closes only the menu', async ({ page }) => {
  test.slow();
  for (const [path, station] of [
    ['/about', 'About'],
    ['/projects', 'Projects'],
    ['/projects/six-layer-ecu', 'Projects'],
    ['/contact', 'Contact'],
  ] as const) {
    await page.goto(path);
    await expect(page.locator('[role="dialog"] header').first(), path).toBeVisible();
    const toggle = page.locator('.metro__toggle');
    await toggle.click();
    await expect(toggle, path).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.metro [aria-current]'), path).toHaveText(station);
    await page.keyboard.press('Escape');
    await expect(toggle, path).toHaveAttribute('aria-expanded', 'false');
    await expect(page, path).toHaveURL(new RegExp(`${path}$`));
    // nothing else in the page's bar lies under the button
    const clear = await toggle.evaluate((el) => {
      const a = el.getBoundingClientRect();
      const bar = document.querySelector('[role="dialog"] header')!;
      return [...bar.querySelectorAll('button')].every((b) => {
        const r = b.getBoundingClientRect();
        return r.right <= a.left || r.left >= a.right || r.bottom <= a.top || r.top >= a.bottom;
      });
    });
    expect(clear, path).toBe(true);
  }
});

test('the menu goes from page to page, and back to the city', async ({ page }) => {
  test.slow();
  await page.goto('/projects/six-layer-ecu');
  await mark(page);
  const go = async (name: string) => {
    await page.locator('.metro__toggle').click();
    await page.locator('.metro__station', { hasText: name }).click();
  };
  await go('Contact');
  await expect(page).toHaveURL(/\/contact$/);
  await expect(h1(page)).toHaveAccessibleName('Say hello');
  await go('About');
  await expect(page).toHaveURL(/\/about$/);
  await go('Home');
  await expect(page).toHaveURL(/\/$/);
  await expect(h1(page)).toHaveAccessibleName('Harshvardhan Singh');
  expect(await kept(page)).toBe(true);
});

test('a first visit is at dusk; the switch goes on to night, then day, and is remembered', async ({
  page,
}) => {
  const theme = page.locator('html');
  await page.goto('/');
  await expect(theme).toHaveAttribute('data-mood', 'dusk');
  await expect(theme).toHaveAttribute('data-theme', 'night'); // dusk wears the night's colours
  const kept = () => page.evaluate(() => localStorage.getItem('neon-deck:theme'));
  expect(await kept()).toBeNull();
  const time = page.getByRole('slider', { name: 'Time of day' });
  await time.click();
  expect(await kept()).toBe('night'); // at once: the page may be left before the switch comes to rest
  await expect(theme).toHaveAttribute('data-mood', 'night');
  await page.goto('/about');
  await expect(theme).toHaveAttribute('data-mood', 'night');
  await page.getByRole('dialog').getByRole('slider', { name: 'Time of day' }).click();
  expect(await kept()).toBe('day');
  await expect(theme).toHaveAttribute('data-theme', 'day');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('every page still has its text, its links and an email address', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    const { baseURL } = test.info().project.use;
    for (const [path, text] of [
      ['/', /fast, reliable software/],
      ['/about', /Senior Data Acquisition Engineer/],
      ['/about', /scikit-learn/],
      ['/about', /STM32CubeIDE/],
      ['/skills', /scikit-learn/],
      ['/experience', /Senior Data Acquisition Engineer/],
      ['/projects', /Custom 6-Layer Mixed-Signal ECU/],
      ['/projects/verse-job-tracker', /Verse/],
      ['/contact', /code\.hvs@gmail\.com/],
    ] as const) {
      await page.goto(`${baseURL}${path}`);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.getByRole('main').getByText(text).first()).toBeVisible();
      await expect(page.locator('#plain a[href="/contact"]').first()).toBeAttached();
      await expect(page.locator('#gates:visible, .opening')).toHaveCount(0);
    }
    await context.close();
  });
});

test('the contact form says what is wrong, field by field', async ({ page }) => {
  await page.goto('/contact');
  const form = page.locator('.about .form');
  await form.locator('[name=name]').fill('Ada');
  await form.locator('.form__send').click();
  await expect(form.locator('[name=name]')).not.toHaveAttribute('aria-invalid', 'true');
  await expect(form.locator('[name=email]')).toBeFocused();
  await expect(form.locator('[aria-invalid=true]')).toHaveCount(3);
});

test("the question about return visits is one of the city's signs, both answers alike", async ({
  page,
}) => {
  await page.goto('/');
  const bar = page.getByRole('region', { name: 'Analytics choice' });
  await expect(bar).toHaveClass(/sign/);
  const look = (name: string) =>
    bar.getByRole('button', { name }).evaluate((el) => {
      const { color, fontFamily, fontSize, minHeight } = getComputedStyle(el);
      return { color, fontFamily, fontSize, minHeight };
    });
  const accept = await look('Accept');
  expect(accept.fontFamily).toMatch(/Federo/);
  expect(await look('Decline')).toEqual(accept);
  await page.goto('/privacy'); // that page has its own shell
  await expect(page.getByRole('region', { name: 'Analytics choice' })).not.toHaveClass(/sign/);
});
