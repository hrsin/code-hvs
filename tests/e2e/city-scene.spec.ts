/**
 * The 3D city itself, drawn in software here (SwiftShader), so it runs on its lowest level and is
 * given plenty of time. What it looks like is checked by eye; these check that it starts, moves
 * with the page, gives way to the still picture, and keeps clear of data savers.
 */
import { CITY_TEST, expect, heading, test, type Page } from './fixtures';
import { trackErrors } from './helpers/integrity';

test.use({ sceneQuality: 'auto', viewport: { width: 900, height: 600 } });
test.skip(({ browserName }) => browserName !== 'chromium', 'one software renderer is enough');
test.beforeEach(() => test.setTimeout(CITY_TEST));

const state = (page: Page) => page.locator('html');

test('builds, and goes to a section from its link', async ({ page }) => {
  // Straight there: the flight takes 36 frames, and a CI runner draws one every 5 s (timeline.test.ts flies it).
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = trackErrors(page);
  await page.goto('/?quality=low');
  await expect(state(page)).toHaveAttribute('data-city', 'ready');
  await expect(page.locator('.stage')).toBeVisible();
  await page.getByRole('navigation', { name: 'Sections' }).locator('button').last().click();
  await expect(page.locator('#contact')).toHaveAttribute('data-on', 'true', { timeout: 90_000 });
  expect(errors).toEqual([]);
});

test('a lost graphics context leaves a readable page', async ({ page }) => {
  await page.goto('/?quality=low');
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas.stage, .stage canvas')!;
    canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
  });
  await expect(state(page)).toHaveAttribute('data-city', 'flat');
  await expect(heading(page)).toBeVisible();
  await page.locator('#contact').scrollIntoViewIfNeeded();
  await expect(page.locator('#contact form')).toBeVisible();
});

test('without a graphics card, the still picture shows and the engine stays away', async ({
  page,
}) => {
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  await page.goto('/'); // no choice made: this browser draws WebGL in software
  await expect(state(page)).toHaveAttribute('data-city', 'flat');
  await expect(heading(page)).toBeVisible();
  expect(asked.filter((u) => /\/Engine\./.test(u))).toEqual([]);
});

test('with 3D off, neither the engine nor its textures are downloaded', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  await page.goto('/?quality=off');
  await expect(state(page)).toHaveAttribute('data-city', 'flat');
  await page.waitForTimeout(500);
  expect(asked.filter((u) => /\/textures\/|\/Engine\./.test(u))).toEqual([]);
  expect(asked.some((u) => u.includes('/stills/city-night.webp'))).toBe(true);
});
