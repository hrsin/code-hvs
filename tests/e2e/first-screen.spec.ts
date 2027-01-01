// The page can be read before the app is there (ADR-106).
import { test, expect, type Page } from '@playwright/test';

/** The app never comes. */
const noApp = (page: Page) => page.route(/CityLayout[^/]*\.js/, (r) => r.abort());

// `off`: a device without 3D, for which the app leaves some things out; the server cannot know
for (const [path, words, quality, width] of [
  ['/projects', 'Things I’ve built'],
  ['/contact', 'Say hello'],
  ['/contact', 'Say hello', 'off'],
  ['/contact', 'Say hello', 'off', 1000],
  ['/projects', 'Things I’ve built', 'off'],
  ['/projects/six-layer-ecu', /Mixed-Signal ECU/],
  ['/about', /I’m Harshvardhan Singh/],
] as [string, string | RegExp, string?, number?][])
  test(`${path}${quality ? ` without 3D${width ? ` at ${width}px` : ''}` : ''} can be read while the app is on its way, and stays put when it comes`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    if (width) await page.setViewportSize({ width, height: 800 });
    if (quality) await page.addInitScript((q) => localStorage.setItem('hvs:quality', q), quality);
    let go = () => {};
    const held = new Promise<void>((done) => (go = done));
    await page.route(/CityLayout[^/]*\.js/, async (r) => {
      await held;
      await r.continue();
    });
    await page.goto(path, { waitUntil: 'commit' });
    const server = page.locator('#first').getByText(words).first();
    await expect(page.locator('#first > *')).toHaveCSS('position', 'fixed'); // its styles are here
    await expect(server).toBeVisible();
    // the lettering, or a moment: some browsers never call it ready while a script is outstanding
    await page.evaluate(() =>
      Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 1500))]),
    );
    const before = (await server.boundingBox())!;
    if (path === '/contact') await expect(page.locator('#first form')).toHaveAttribute('inert', ''); // what is typed would be lost
    go();
    await expect(page.locator('#first')).toHaveCount(0);
    const after = (await page
      .locator('#city :is(.about, .sc-root)')
      .getByText(words)
      .first()
      .boundingBox())!;
    const moved = (['x', 'y', 'height'] as const).map((k) => Math.abs(after[k] - before[k]));
    expect(Math.max(...moved), JSON.stringify({ before, after })).toBeLessThan(2);
  });

test('a button pressed before the app is there does its work once it is', async ({ page }) => {
  let go = () => {};
  const held = new Promise<void>((done) => (go = done));
  await page.route(/CityLayout[^/]*\.js/, async (r) => {
    await held;
    await r.continue();
  });
  await page.goto('/projects', { waitUntil: 'commit' });
  await page.locator('#first').getByRole('radio', { name: 'Grid' }).click();
  await expect(page).toHaveURL(/projects/);
  go();
  await expect(page.locator('#first')).toHaveCount(0);
  await expect(page.locator('#city .works')).toHaveAttribute('data-view', 'grid');
});

test('words already read do not come in again when the app comes', async ({ page }) => {
  await page.goto('/projects');
  await expect(page.locator('#first')).toHaveCount(0);
  const title = page.locator('#city .works__intro .waits').first();
  await expect(title).toHaveAttribute('data-seen', 'true');
  expect(await title.evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
  await expect(title.locator('div')).toHaveCount(0); // not split into letters that rise
  await expect(page.locator('#hero')).toHaveCount(0); // under the page, and not made before it is left
  await page.getByRole('button', { name: 'Back to the city' }).click();
  await expect(page.locator('#hero')).toBeVisible();
});

test('a project’s page neither fades nor prints in again', async ({ page }) => {
  await page.addInitScript(() => {
    const low: string[] = ((window as unknown as { low: string[] }).low = []);
    const look = () => {
      requestAnimationFrame(look);
      if (document.documentElement?.hasAttribute('data-theme-wait')) return;
      const main = document.querySelector('.sc-root h1');
      for (let e = main; e; e = e.parentElement)
        if (Number(getComputedStyle(e).opacity) < 1) low.push(e.className || e.tagName);
      if (main?.querySelector('[data-printing]')) low.push('printing');
    };
    look();
  });
  await page.goto('/projects/six-layer-ecu');
  await expect(page.locator('#first')).toHaveCount(0);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => (window as unknown as { low: string[] }).low)).toEqual([]);
});

test('the name stands on the gates before the app is there, and nothing of the page through them', async ({
  page,
}) => {
  await noApp(page);
  const picture = page.waitForRequest(/\/stills\/hero-dusk-(wide|tall)\.webp/); // they open onto it
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await picture;
  await expect(page.locator('#gates')).toBeVisible();
  await expect(page.locator('#gates .gates__lit')).toHaveText(['HARSHVARDHAN', 'SINGH']);
  await expect(page.locator('.hero__kicker')).toHaveCount(0); // the app brings the hero's words, and hides them itself
  const words = await page.evaluate(async () => {
    await document.fonts.load("900 expanded 100px 'Archivo Name'", 'A');
    return [...document.querySelectorAll<HTMLElement>('.gates__word')].map((e) => {
      const { left, right, top, bottom, width } = e.getBoundingClientRect();
      const style = getComputedStyle(e);
      const planned = (Number(style.getPropertyValue('--w')) / 100) * parseFloat(style.fontSize);
      return { left, right, top, bottom, width, planned, wide: innerWidth };
    });
  });
  for (const w of words) {
    // the size comes from widths measured beforehand: with a stale nameplate.json or another font they part
    expect(Math.abs(w.width / w.planned - 1), JSON.stringify(w)).toBeLessThan(0.02);
    expect(w.left).toBeGreaterThanOrEqual(0);
    expect(w.right).toBeLessThanOrEqual(w.wide);
  }
  const [a, b] = words as [(typeof words)[0], (typeof words)[0]];
  expect(b.left >= a.right || b.top >= a.bottom - 1).toBe(true); // beside it, or under it on a phone
});
