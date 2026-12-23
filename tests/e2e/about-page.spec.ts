/** The About page's pinned map, and the strip that ends the pages over the city (ADR-095). */
import { expect, test } from './fixtures';

test('the map stays put while its words go through the three places', async ({ page }) => {
  await page.goto('/about');
  const map = page.locator('.home-map');
  await page.locator('.about__map').evaluate((el) => el.scrollIntoView());
  await expect(map).toBeVisible({ timeout: 15_000 });
  test.skip((await map.getAttribute('data-map')) === 'off', 'no WebGL here');
  const words = map.locator('.home-map__step');
  for (const i of [0, 1, 2]) {
    await map.evaluate((el, n) => {
      const box = el.getBoundingClientRect();
      const turn = (box.height - innerHeight) / 3;
      el.closest('.about')!.scrollBy({ top: box.top + (n + 0.5) * turn, behavior: 'instant' });
    }, i);
    await expect(words.nth(i)).toHaveAttribute('data-on', 'true', { timeout: 15_000 });
    await expect(map.locator('[data-on="true"]')).toHaveCount(1);
    const top = await map
      .locator('.home-map__stage')
      .evaluate((el) => el.getBoundingClientRect().top);
    expect(Math.abs(top)).toBeLessThan(1);
  }
});

for (const path of ['/about', '/projects'])
  test(`${path} ends with the ways to get in touch`, async ({ page }) => {
    await page.goto(path);
    const foot = page.locator('.about .foot');
    for (const name of ['Get in touch', 'Email', 'GitHub', 'LinkedIn', 'Résumé', 'Privacy'])
      await expect(foot.getByRole('link', { name })).toHaveAttribute('href', /.+/);
    await expect(foot).toContainText('Harshvardhan Singh');
    await foot.getByRole('link', { name: 'Get in touch' }).click();
    await expect(page).toHaveURL(/\/contact$/);
  });

test('the contact page ends with the small print alone, and Privacy opens', async ({ page }) => {
  await page.goto('/contact');
  const links = page.locator('.about .foot').getByRole('link');
  await expect(links).toHaveCount(1);
  await page.getByRole('button', { name: 'Decline' }).click(); // on a phone the question lies over the strip
  await links.click();
  await expect(page).toHaveURL(/\/privacy$/);
});
