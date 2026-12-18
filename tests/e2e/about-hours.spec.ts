/**
 * The About page's activity chart with live hours (ADR-077). /api/activity is mocked: the
 * production build under test has no database.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const section = (page: Page) =>
  page.locator('.about__section', { has: page.locator('.about__pulse') });
const kinds = (page: Page) => page.getByRole('group', { name: 'Kind of activity' });

async function openChart(page: Page) {
  await page.goto('/about');
  await section(page).scrollIntoViewIfNeeded();
  await expect(section(page).locator('.pulse canvas')).toBeVisible({ timeout: 15_000 });
}

test('recorded hours show as a kind on the chart, with the hours wording', async ({ page }) => {
  await page.route('**/api/activity', (route) =>
    route.fulfill({
      json: {
        kinds: [{ id: 'coding', name: 'Coding' }],
        days: [
          { date: '2026-12-14', coding: 2 },
          { date: '2026-12-15', coding: 3.5 },
        ],
      },
    }),
  );
  await openChart(page);
  await expect(kinds(page).getByRole('button', { name: 'Coding' })).toBeVisible();
  await expect(kinds(page).getByRole('button', { name: 'GitHub' })).toBeVisible();
  await expect(section(page)).toContainText('Where my time goes');
});

for (const [name, answer] of [
  ['a server error', { status: 500, body: 'oops' }],
  ['an HTML page', { status: 200, body: '<html>nope</html>', contentType: 'text/html' }],
  ['a malformed payload', { status: 200, json: { kinds: 'x' } }],
] as const) {
  test(`with ${name} the chart shows GitHub as before`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/api/activity', (route) => route.fulfill(answer));
    await openChart(page);
    await expect(section(page)).toContainText('My GitHub, day by day');
    await expect(kinds(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
