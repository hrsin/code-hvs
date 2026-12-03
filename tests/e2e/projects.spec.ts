/**
 * /projects index (phase 08 T1): area filter with URL sync, keyboard use, deep links, the empty
 * state and the no-JS fallback. Counts come from the public projects (lab-sample never appears).
 */
import { test as plain } from '@playwright/test';
import { expect, test } from './fixtures';

const CARDS = '.pgrid__item:visible';
const filter = (page: import('@playwright/test').Page, name: string) =>
  page.getByRole('group', { name: 'Filter projects by area' }).getByRole('button', {
    name: new RegExp(`^${name}$`),
  });

test('the bar offers All + the areas in use; every public project is listed', async ({ page }) => {
  await page.goto('/projects');
  const bar = page.getByRole('group', { name: 'Filter projects by area' });
  await expect(bar.getByRole('button')).toHaveText([/^All/, /^Embedded/, /^Data/, /^Web/, /^AI/]);
  await expect(filter(page, 'All')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(CARDS)).toHaveCount(5);
  await expect(page.locator('[href="/projects/lab-sample"]')).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'Showing' })).toHaveText(
    'Showing all 5 projects.',
  );
});

test('keyboard: Enter / Space filter, the URL follows, the status is announced', async ({
  page,
}) => {
  await page.goto('/projects');
  await filter(page, 'Embedded').focus();
  await page.keyboard.press('Enter');
  await expect(filter(page, 'Embedded')).toHaveAttribute('aria-pressed', 'true');
  await expect(filter(page, 'All')).toHaveAttribute('aria-pressed', 'false');
  await expect(page).toHaveURL(/\/projects\?c=embedded$/);
  await expect(page.locator(CARDS)).toHaveCount(2);
  await expect(page.locator('.pgrid__status')).toHaveText('Showing 2 projects in Embedded.');

  await filter(page, 'Web').focus();
  await page.keyboard.press('Space');
  await expect(page).toHaveURL(/\?c=web$/);
  await expect(page.locator(CARDS)).toHaveCount(2);
  await expect(page.locator(`${CARDS} a`).first()).toHaveAttribute(
    'href',
    /verse-job-tracker|orion-website/,
  );

  await filter(page, 'All').click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.locator(CARDS)).toHaveCount(5);
});

test('a deep link restores the filter', async ({ page }) => {
  await page.goto('/projects?c=data');
  await expect(filter(page, 'Data')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(CARDS)).toHaveCount(1);
  await expect(page.locator(`${CARDS} a`)).toHaveAttribute(
    'href',
    '/projects/lap-analysis-toolchain',
  );
});

test('an unknown area shows the empty state, with a way back', async ({ page }) => {
  await page.goto('/projects?c=quantum');
  await expect(page.locator(CARDS)).toHaveCount(0);
  const empty = page.locator('.pgrid__empty');
  await expect(empty).toBeVisible();
  await empty.getByRole('button', { name: 'Show all projects' }).click();
  await expect(page.locator(CARDS)).toHaveCount(5);
  await expect(empty).toBeHidden();
  await expect(filter(page, 'All')).toBeFocused();
  await expect(page).toHaveURL(/\/projects$/);
});

plain.describe('without JavaScript', () => {
  plain.use({ javaScriptEnabled: false });

  plain('every project is listed and the bar is not offered', async ({ page }) => {
    await page.goto('/projects?c=data');
    await expect(page.locator('.pgrid__item')).toHaveCount(5);
    await expect(page.locator('.pgrid__bar')).toBeHidden();
  });
});
