/**
 * The pages that stand over the home page (ADR-107): their parts, and the way from them to it. That each has one h1 in
 * the one main landmark is in smoke.spec.ts, which opens them all.
 */
import { expect, heading, test } from './fixtures';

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
