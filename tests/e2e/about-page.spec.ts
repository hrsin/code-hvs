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

test('without WebGL the map leaves no empty screens behind', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string) {
      return type.startsWith('webgl') ? null : get.call(this, type);
    } as typeof get;
  });
  await page.goto('/about');
  const map = page.locator('.home-map');
  await page.locator('.about__map').evaluate((el) => el.scrollIntoView());
  await expect(map).toHaveAttribute('data-map', 'off', { timeout: 15_000 });
  // the three texts and the line about the map's source, nothing more
  const spare = await page.locator('.about__map').evaluate((el) => {
    const parts = [...el.children].map((c) => c.getBoundingClientRect().height);
    return el.getBoundingClientRect().height - parts.reduce((a, b) => a + b, 0);
  });
  expect(spare).toBeLessThan(40);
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

test('what stands on a plate keeps its colours when the time of day changes', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('neon-deck:theme', 'day'));
  await page.goto('/about');
  await expect(page.locator('.about__time canvas')).toBeVisible();
  const grain = (of: string) =>
    page.locator(of).evaluate((el) => getComputedStyle(el).getPropertyValue('--grain').trim());
  const onPlate = await grain('.about__time');
  expect(await grain('.about')).not.toBe(onPlate); // by day the open page has a deeper one
  await page.getByRole('dialog').getByRole('slider', { name: 'Time of day' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-mood', 'dusk');
  expect(await grain('.about__time')).toBe(onPlate);
  expect(await grain('.about')).toBe(onPlate);
});

for (const [theme, teal] of [
  ['night', '#3f8f8f'],
  ['day', '#5fa8a4'],
] as const)
  test(`the map is drawn in the page's teal by ${theme}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('neon-deck:theme', t), theme);
    await page.goto('/about');
    const land = await page
      .locator('.home-map')
      .evaluate((el) => getComputedStyle(el).getPropertyValue('--map-land').trim());
    expect(land).toBe(teal);
  });

test('a chosen category lights in its colour on the tree', async ({ page }) => {
  await page.goto('/skills');
  const helix = page.locator('.skill-strands');
  await helix.getByRole('button').nth(1).click();
  const amber = 'rgb(255, 156, 72)'; // css(SKILL_HUES[0])
  await expect(helix.locator('.picker__named')).toHaveCSS('color', amber);
});

test('each role has its colour on the billboard, in the list and in the tower', async ({
  page,
}) => {
  await page.goto('/experience');
  for (const part of ['.roles ol > li', '.tower__floor']) {
    await expect(page.locator(part)).toHaveCount(3);
    const tones = await page
      .locator(part)
      .evaluateAll((els) => els.map((e) => (e as HTMLElement).style.getPropertyValue('--tone')));
    expect(new Set(tones.filter(Boolean)).size, part).toBe(3);
  }
});
