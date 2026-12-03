/**
 * /projects/[slug] (phase 08 T2): every public project renders hero → write-up → pager, owner
 * TODOs ship as "details coming soon" (never the questions), the pager follows the index order,
 * and lab projects have no public page.
 */
import { expect, test } from './fixtures';
import { measureContrast } from './helpers/contrast';

/** Detail hrefs in the /projects index order (the pager's order). */
async function indexOrder(page: import('@playwright/test').Page): Promise<string[]> {
  await page.goto('/projects');
  return page.locator('.pgrid__item a').evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
}

test('every public project renders: one h1, the write-up, no owner questions', async ({ page }) => {
  const hrefs = await indexOrder(page);
  expect(hrefs).toHaveLength(5);
  for (const href of hrefs) {
    const res = await page.goto(href);
    expect(res?.status(), href).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 2, name: 'Problem' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText('TODO(owner)');
    await expect(page.getByRole('navigation', { name: 'More projects' })).toBeVisible();
  }
});

test('the ECU page: hero facts, stack, metrics, and quiet "details coming soon" notes', async ({
  page,
}) => {
  await page.goto('/projects/six-layer-ecu');
  await expect(page.locator('h1')).toHaveText('Custom 6-Layer Mixed-Signal ECU');
  await expect(page.locator('.phero__facts')).toContainText('Lead, Embedded Systems');
  await expect(page.getByRole('list', { name: 'Stack' }).getByRole('listitem')).toHaveCount(6);
  await expect(page.getByRole('list', { name: 'Results' }).getByRole('listitem')).toHaveCount(3);
  const notes = page.locator('[data-todo-owner="soon"]');
  expect(await notes.count()).toBeGreaterThan(0);
  await expect(notes.first()).toHaveText('Details coming soon.');
  await expect(page.locator('main')).not.toContainText('What was failing');
});

test('prev / next walk the index order without wrapping', async ({ page }) => {
  const hrefs = await indexOrder(page);
  const pager = page.getByRole('navigation', { name: 'More projects' });
  await page.goto(hrefs[0]!);
  await expect(pager.locator('[rel="prev"]')).toHaveCount(0);
  for (const href of hrefs.slice(1)) {
    await pager.locator('[rel="next"]').click();
    await page.waitForURL(`**${href}`);
    await expect(page.locator('h1')).toBeFocused(); // the transition system's focus move
  }
  await expect(pager.locator('[rel="next"]')).toHaveCount(0);
  await pager.locator('[rel="prev"]').click();
  await page.waitForURL(`**${hrefs.at(-2)}`);
});

test('lab projects have no public page', async ({ page }) => {
  const res = await page.goto('/projects/lab-sample');
  expect(res?.status()).toBe(404);
});

test.describe('contrast over the scene', () => {
  test.use({ sceneQuality: 'auto' });

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`every text run meets AA at ${viewport.width}px (phase 07 method)`, async ({ page }) => {
      test.slow();
      await page.setViewportSize(viewport);
      await page.goto('/projects/six-layer-ecu');
      const height = await page.locator('main article').evaluate((e) => e.scrollHeight);
      const failures: string[] = [];
      let measured = 0;
      for (let y = 0; y < height; y += viewport.height * 0.8) {
        await page.evaluate((to) => window.scrollTo({ top: to, behavior: 'instant' }), y);
        await page.waitForTimeout(1200);
        const runs = await measureContrast(page, 'main article');
        measured += runs.length;
        for (const r of runs) {
          if (r.ratio < r.required) failures.push(`${y | 0}: ${r.text} ${r.ratio.toFixed(2)}`);
        }
      }
      expect(measured).toBeGreaterThan(20);
      expect(failures).toEqual([]);
    });
  }
});
