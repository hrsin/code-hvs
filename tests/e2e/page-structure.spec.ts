/**
 * What a crawler or a screen reader finds at each address once the app has started: that page, and
 * nothing of the home page it stands over (ADR-107).
 */
import { expect, heading, test } from './fixtures';

const PAGES = [
  ['/about', /^I’m Harshvardhan Singh, a software engineer/],
  ['/experience', 'Three years, three roles, one team'],
  ['/skills', 'What I’m good at'],
  ['/projects', 'Things I’ve built'],
  ['/projects/six-layer-ecu', 'Custom 6-Layer Mixed-Signal ECU'],
  ['/contact', 'Say hello'],
] as const;

for (const [path, title] of PAGES)
  test(`${path}: one h1, its own, inside the one main landmark`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('#first, #plain')).toHaveCount(0); // the app's own page is there
    await expect(page.locator('h1')).toHaveCount(1); // inert ones count: a crawler reads them
    await expect(page.locator('h1')).toHaveAccessibleName(title);
    await expect(page.locator('.ui .panel')).toHaveCount(0);
    await expect(page.locator('main, [role="main"]')).toHaveCount(1);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveCount(1);
  });

test('experience and skills show their own part of About, which has it all', async ({ page }) => {
  const parts = page.locator('.about :is(.about__intro, .about__roles, .about__helix)');
  const shown = () =>
    parts.evaluateAll((els) => els.map((e) => /about__(intro|roles|helix)/.exec(e.className)![1]));
  for (const [path, want] of [
    ['/about', ['intro', 'roles', 'helix']],
    ['/experience', ['roles']],
    ['/skills', ['helix']],
  ] as const) {
    await page.goto(path);
    await expect(page.locator('#city .about h1')).toBeVisible();
    expect(await shown(), path).toEqual(want);
    // no level is skipped on the way down
    const levels = await page
      .locator('.about :is(h1, h2, h3, h4)')
      .evaluateAll((els) => els.map((e) => Number(e.ariaLevel ?? e.tagName[1])));
    for (const [i, l] of levels.entries())
      expect(l - (levels[i - 1] ?? 0), `${path}: ${levels.join(' ')}`).toBeLessThanOrEqual(1);
  }
});

test('leaving a page opened by its address brings the home page, ready to use', async ({
  page,
}) => {
  await page.goto('/projects/six-layer-ecu');
  await page.getByRole('dialog').getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/\/(#.*)?$/);
  await expect(page.locator('.sc-root h1')).toHaveCount(0); // it takes a moment to close
  await expect(heading(page)).toHaveAccessibleName('Harshvardhan Singh');
  await expect(page.locator('.ui .panel')).toHaveCount(5);
  await expect(page.getByRole('main')).toHaveCount(1);
  // the keyboard is back at the project it came from
  await expect(
    page.locator('#projects a[href="/projects/six-layer-ecu"]').and(page.locator(':focus')),
  ).toHaveCount(1);
});

test('the menu goes from such a page to a section of the home page', async ({ page }) => {
  await page.goto('/contact');
  await page.locator('.metro__toggle').click();
  await page.locator('.metro a[href="/#skills"]').click();
  await expect(page).toHaveURL(/\/(#skills)?$/);
  await expect(page.locator('#skills')).toBeInViewport();
  await expect(page.locator('.metro__toggle')).toBeInViewport();
});

test.describe('with the city drawn', () => {
  test.use({ sceneQuality: 'auto' });
  test('the home page is there after a page opened by its address', async ({ page }) => {
    test.slow();
    await page.goto('/contact');
    await expect(page.locator('.ui .panel')).toHaveCount(0);
    await page.getByRole('button', { name: 'Back to the city' }).click();
    await expect(page.locator('#hero')).toHaveAttribute('data-on', 'true');
    await expect(page.locator('#hero')).toBeVisible();
    await expect(page.locator('#skills')).toBeHidden(); // only the section the city is at
  });
});
