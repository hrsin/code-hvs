import { expect, heading, test } from './fixtures';
import { trackErrors } from './helpers/integrity';
import { CITY_ROUTES } from './routes';

const HEADINGS: Record<(typeof CITY_ROUTES)[number], RegExp> = {
  '/': /Harshvardhan Singh/,
  '/about': /I’m Harshvardhan Singh, a software engineer/,
  '/projects': /Things I’ve built/,
  '/projects/six-layer-ecu': /Custom 6-Layer Mixed-Signal ECU/,
  '/experience': /I’m Harshvardhan Singh, a software engineer/,
  '/skills': /I’m Harshvardhan Singh, a software engineer/,
  '/contact': /Say hello/,
};

for (const route of CITY_ROUTES) {
  test(`${route} answers 200 and shows its page, with one h1 to read`, async ({ page }) => {
    const errors = trackErrors(page);
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    // Pages behind the open one are inert, so only its own heading counts.
    const h1 = heading(page);
    await expect(h1).toHaveCount(1);
    await expect(h1).toHaveAccessibleName(HEADINGS[route]);
    await expect(page.locator('#plain')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test('unknown addresses serve the 404 page', async ({ page }) => {
  for (const path of ['/no-such-page', '/projects/no-such-project']) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
    await expect(page.locator('h1')).toHaveText('Signal lost');
  }
});
