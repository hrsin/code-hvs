// The page can be read before the app is there (ADR-106).
import { test, expect, type Page } from '@playwright/test';
import { lockup } from '../../src/core/city/opening/lockup';
import { face } from '../../src/core/city/opening/lettering';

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

test('the name stands in the mist where the opening draws it', async ({ page }) => {
  await noApp(page);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.nameplate:visible')).toHaveCount(1);
  await page.evaluate(() => document.fonts.ready);
  const got = await page.evaluate(
    async ({ font }) => {
      await document.fonts.load(font, 'A');
      const pen = document.createElement('canvas').getContext('2d')!;
      pen.font = font;
      const rows = [...document.querySelectorAll<HTMLElement>('.nameplate span')].filter(
        (e) => e.offsetWidth,
      );
      return {
        w: innerWidth,
        h: innerHeight,
        rows: rows.map((e) => {
          const box = e.getBoundingClientRect();
          const m = pen.measureText(e.textContent.trim());
          return {
            word: e.textContent.trim(),
            x: box.x,
            foot: box.bottom,
            size: parseFloat(getComputedStyle(e).fontSize),
            letters: { width: m.width, cap: m.actualBoundingBoxAscent },
          };
        }),
      };
    },
    { font: face(100) },
  );
  const letters = Object.fromEntries(got.rows.map((r) => [r.word, r.letters]));
  const drawn = lockup('Harshvardhan Singh', got.w, got.h, (word) => letters[word]!);
  expect(got.rows.map((r) => r.word)).toEqual(drawn.map((r) => r.word));
  drawn.forEach((r, i) => {
    expect(Math.abs(got.rows[i]!.size - r.size), r.word).toBeLessThan(r.size * 0.01 + 1);
    expect(Math.abs(got.rows[i]!.x - r.x), r.word).toBeLessThan(3);
    expect(Math.abs(got.rows[i]!.foot - r.y), r.word).toBeLessThan(4);
  });
});
