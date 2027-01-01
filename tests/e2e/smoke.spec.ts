import { expect, heading, test } from './fixtures';
import { trackErrors } from './helpers/integrity';
import { CITY_ROUTES } from './routes';

const HEADINGS: Record<(typeof CITY_ROUTES)[number], RegExp> = {
  '/': /Harshvardhan Singh/,
  '/about': /^I’m Harshvardhan Singh, a software engineer/,
  '/projects': /Things I’ve built/,
  '/projects/six-layer-ecu': /Custom 6-Layer Mixed-Signal ECU/,
  '/experience': /Three years, three roles, one team/,
  '/skills': /What I’m good at/,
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
    await expect(page.locator('#first, #plain')).toHaveCount(0); // the app's own page is there
    // what a crawler or a screen reader finds: that page, and nothing of the home page it stands over (ADR-107)
    await expect(page.locator('h1')).toHaveCount(1); // inert ones count: a crawler reads them
    await expect(page.locator('.ui .panel')).toHaveCount(route === '/' ? 5 : 0);
    await expect(page.locator('main, [role="main"]')).toHaveCount(1);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveCount(1);
    expect(errors).toEqual([]);
  });
}
