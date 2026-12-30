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
      w.shownAs = root.dataset.mood ?? '';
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

for (const [mood, theme, name] of [
  ['night', 'night', 'Night'],
  ['dusk', 'night', 'Dusk'],
  ['day', 'day', 'Day'],
] as const)
  test(`a saved ${mood} default is what a new visitor sees first, and is not kept as a choice`, async ({
    page,
  }) => {
    await watchReveal(page);
    await mock(page, { json: { theme: mood } });
    await page.goto('/');
    await expect(html(page)).toHaveAttribute('data-theme', theme);
    await expect(html(page)).toHaveAttribute('data-mood', mood);
    expect(await shownAs(page)).toBe(mood);
    await expect(ink(page)).toHaveAttribute('content', THEME_INK[theme]);
    await expect(timeOfDay(page)).toHaveAttribute('aria-valuetext', name);
    expect(await stored(page)).toBeNull();
  });

test('a visitor who chose day stays in day and asks nothing', async ({ page }) => {
  await page.addInitScript((k) => localStorage.setItem(k, 'day'), THEME_KEY);
  const asked = await mock(page, { json: { theme: 'night' } });
  await page.goto('/');
  await expect(html(page)).toHaveAttribute('data-theme', 'day');
  await expect(ink(page)).toHaveAttribute('content', THEME_INK.day);
  await expect(timeOfDay(page)).toHaveAttribute('aria-valuetext', 'Day');
  expect(asked).toEqual([]);
});

test('a failing answer gives dusk', async ({ page }) => {
  await watchReveal(page);
  await mock(page, { status: 500, body: 'oops' });
  await page.goto('/');
  await expect(html(page)).toHaveAttribute('data-theme', 'night');
  expect(await shownAs(page)).toBe('dusk');
  await expect(ink(page)).toHaveAttribute('content', THEME_INK.night);
});

test('a slow answer gives dusk on a dark ground, and arriving late changes nothing', async ({
  page,
}) => {
  await page.route('**/api/theme', async (route) => {
    await new Promise((r) => setTimeout(r, 3000));
    await route.fulfill({ json: { theme: 'day' } }).catch(() => {});
  });
  // the ground while the page waits: never the browser's white
  await page.addInitScript(() => {
    const w = window as Window & { ground?: string };
    const look = () => {
      const root = document.documentElement;
      if (document.body && root?.hasAttribute('data-theme-wait'))
        w.ground = getComputedStyle(root).backgroundColor;
      else if (w.ground) return;
      requestAnimationFrame(look);
    };
    look();
  });
  const late = page.waitForResponse('**/api/theme');
  await page.goto('/');
  await expect(html(page)).not.toHaveAttribute('data-theme-wait');
  expect(await page.evaluate(() => (window as { ground?: string }).ground)).toBe('rgb(5, 4, 10)');
  await late;
  await expect(html(page)).toHaveAttribute('data-mood', 'dusk');
});

test('the built answer without a database is dusk', async ({ request }) => {
  const res = await request.get('/api/theme');
  expect(await res.json()).toEqual({ theme: 'dusk' });
});

test('the page itself is dusk before any script runs', async ({ request }) => {
  const body = await (await request.get('/')).text();
  expect(body).toMatch(/<html[^>]*data-theme="night"[^>]*data-mood="dusk"/);
  expect(body).toContain(`<meta name="theme-color" content="${THEME_INK.night}"`);
});
