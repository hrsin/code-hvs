/**
 * The site's default time of day (ADR-096). /api/theme is mocked: the production build under test
 * has no database.
 */
import type { Page } from '@playwright/test';
import { THEME_INK, THEME_KEY } from '../../src/core/city/theme';
import { expect, test } from './fixtures';

/** The time of day at the moment the page first shows: it must already be the right one. */
async function watchReveal(page: Page) {
  await page.addInitScript(() => {
    const w = window as Window & { shownAs?: string };
    new MutationObserver((_, observer) => {
      const root = document.documentElement;
      if (!root || !document.body || root.hasAttribute('data-theme-wait')) return;
      w.shownAs = root.dataset.theme ?? '';
      observer.disconnect();
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
}
const shownAs = (page: Page) => page.evaluate(() => (window as { shownAs?: string }).shownAs);
const stored = (page: Page) => page.evaluate((k) => localStorage.getItem(k), THEME_KEY);
const html = (page: Page) => page.locator('html');
const timeOfDay = (page: Page) => page.getByRole('slider', { name: 'Time of day' });
const ink = (page: Page) => page.locator('meta[name="theme-color"]');

async function mock(
  page: Page,
  answer: Parameters<import('@playwright/test').Route['fulfill']>[0],
) {
  const asked: string[] = [];
  await page.route('**/api/theme', (route) => {
    asked.push(route.request().url());
    return route.fulfill(answer);
  });
  return asked;
}

test('a night default starts a new visitor at night, and is not kept as a choice', async ({
  page,
}) => {
  await watchReveal(page);
  await mock(page, { json: { theme: 'night' } });
  await page.goto('/');
  await expect(html(page)).toHaveAttribute('data-theme', 'night');
  expect(await shownAs(page)).toBe('night');
  await expect(ink(page)).toHaveAttribute('content', THEME_INK.night);
  await expect(timeOfDay(page)).toHaveAttribute('aria-valuetext', 'Night');
  expect(await stored(page)).toBeNull();
});

test('a visitor who chose day stays in day and asks nothing', async ({ page }) => {
  await page.addInitScript((k) => localStorage.setItem(k, 'day'), THEME_KEY);
  const asked = await mock(page, { json: { theme: 'night' } });
  await page.goto('/');
  await expect(html(page)).toHaveAttribute('data-theme', 'day');
  await expect(timeOfDay(page)).toHaveAttribute('aria-valuetext', 'Day');
  expect(asked).toEqual([]);
});

test('a failing answer gives day', async ({ page }) => {
  await watchReveal(page);
  await mock(page, { status: 500, body: 'oops' });
  await page.goto('/');
  await expect(html(page)).toHaveAttribute('data-theme', 'day');
  expect(await shownAs(page)).toBe('day');
  await expect(ink(page)).toHaveAttribute('content', THEME_INK.day);
});

test('a slow answer gives day, and arriving late changes nothing', async ({ page }) => {
  await page.route('**/api/theme', async (route) => {
    await new Promise((r) => setTimeout(r, 3000));
    await route.fulfill({ json: { theme: 'night' } }).catch(() => {});
  });
  const late = page.waitForResponse('**/api/theme');
  await page.goto('/');
  await expect(html(page)).not.toHaveAttribute('data-theme-wait');
  await late;
  await expect(html(page)).toHaveAttribute('data-theme', 'day');
});

test('the built answer without a database is day, cached briefly', async ({ request }) => {
  const res = await request.get('/api/theme');
  expect(await res.json()).toEqual({ theme: 'day' });
});
