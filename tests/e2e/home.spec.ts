/** The home page without the 3D city: the bar at its top, and who gets still pictures in place of the film (ADR-146). */
import { existsSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';

const bar = (page: Page) => page.getByRole('navigation', { name: 'Quick links' });

test('the bar leads to what matters, and says where the page is', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => ((window as Window & { kept?: true }).kept = true));
  const links = bar(page).getByRole('link');
  await expect(links).toHaveText(['Projects', 'Experience', 'Résumé', 'Contact']);
  await expect(bar(page).locator('[aria-current]')).toHaveCount(0);
  for (const [name, id] of [
    ['Contact', 'contact'], // one jump over all there is between
    ['Projects', 'projects'],
    ['Experience', 'about'],
  ] as const) {
    await bar(page).getByRole('link', { name }).click();
    await expect(page.locator(`#${id}`).getByRole('heading', { level: 2 })).toBeInViewport();
    await expect(bar(page).locator('[aria-current]')).toHaveText(name);
  }
  expect(await page.evaluate(() => (window as Window & { kept?: true }).kept)).toBe(true); // without a reload
  const resume = bar(page).getByRole('link', { name: 'Résumé (PDF)' });
  await expect(resume).toHaveAttribute('href', '/resume.pdf');
  await expect(resume).toHaveAttribute('target', '_blank');
});

test('the bar is whole and clear of its neighbours at every width', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 360, 760, 761, 900, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const faults = await page.evaluate(() => {
      const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      const ways = box('.ways');
      const out = [...document.querySelectorAll<HTMLElement>('.ways__go')]
        .filter((a) => {
          const r = a.getBoundingClientRect();
          return r.left < ways.left || r.right > ways.right || r.height < 40;
        })
        .map((a) => a.textContent);
      if (ways.left < 0 || ways.right > innerWidth) out.push('the bar itself');
      for (const s of ['.brand', '[role=slider]']) {
        const r = box(s);
        if (
          r.left < ways.right &&
          ways.left < r.right &&
          r.top < ways.bottom &&
          ways.top < r.bottom
        )
          out.push(`over ${s}`);
      }
      return out;
    });
    expect(faults, `${width}`).toEqual([]);
  }
});

test.describe('with the films in the build', () => {
  // they are not in git, so CI has none (ADR-123): there everybody gets the live city
  test.skip(() => !existsSync('public/city-video'), 'no films here: npm run film:pack');
  test.use({ sceneQuality: 'auto' });

  for (const [who, calm, saving] of [
    ['who wants less motion', true, false],
    ['who saves data', false, true],
  ] as const)
    test(`${who} gets still pictures, and no film is fetched`, async ({ page }) => {
      const asked: string[] = [];
      page.on('request', (r) => asked.push(r.url()));
      await page.emulateMedia({ reducedMotion: calm ? 'reduce' : 'no-preference' });
      await page.addInitScript(
        (saveData) =>
          Object.defineProperty(navigator, 'connection', {
            value: { saveData },
            configurable: true,
          }),
        saving,
      );
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('data-city', 'flat');
      await bar(page).getByRole('link', { name: 'Contact' }).click();
      await expect.poll(() => asked.some((u) => /\/stills\/contact-/.test(u))).toBe(true);
      expect(asked.filter((u) => /\/city-video\/|\/(engine|joined)\./i.test(u))).toEqual([]);
    });
});
