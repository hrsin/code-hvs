/**
 * /experience (phase 08 T3): every bullet of every role, the anchors scene props and the landing
 * link to, the drawn timeline, and hash arrival below the fixed nav (deep link and after a
 * view transition).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from './fixtures';
import { measureContrast } from './helpers/contrast';

const DIR = join(process.cwd(), 'src/content/experience');
const ROLES = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .map(
    (f) => JSON.parse(readFileSync(join(DIR, f), 'utf8')) as { anchor: string; bullets: string[] },
  );

/** Overlay wipe + page enter + glide; generous because the suite runs the live scene in parallel. */
const ARRIVAL_MS = 10_000;

/** The target's top relative to the bottom of the fixed nav (it should sit just below it). */
const offsetBelowNav = (page: Page, id: string) =>
  page.evaluate((sel) => {
    const nav = document.getElementById('site-header')!.getBoundingClientRect();
    return document.getElementById(sel)!.getBoundingClientRect().top - nav.height;
  }, id);

test('every role with every bullet, then achievements and education', async ({ page }) => {
  await page.goto('/experience');
  for (const role of ROLES) {
    const item = page.locator(`#${role.anchor}`);
    await expect(item.locator('.roles__bullets > li')).toHaveText(role.bullets);
  }
  await expect(page.locator('#roles .tl')).toHaveCount(ROLES.length);
  await expect(page.locator('#achievements .awards__title')).toHaveText([
    'Best Firmware Award',
    'Formula Student Austria 2024 Endurance',
  ]);
  const best = page.locator('#award-best-firmware');
  await expect(best.locator('.awards__event')).toHaveText('Formula Bharat 2026');
  await expect(best.locator('.awards__metrics li')).toHaveCount(1); // "40+", not the word headline
  await expect(page.locator('#education')).toContainText('CGPA: 8.98 / 10');
  await expect(page.locator('#education')).toContainText('Honors in Data Science');
  // Newest first.
  await expect(page.locator('#roles .tl').first()).toHaveAttribute('id', 'lead');
});

test('a deep link lands the role just below the nav', async ({ page }) => {
  await page.goto('/experience#bms');
  await expect.poll(() => offsetBelowNav(page, 'bms')).toBeGreaterThanOrEqual(0);
  expect(await offsetBelowNav(page, 'bms')).toBeLessThan(48);
});

test('from the landing page: the transition enters, then glides to #bms and focuses it', async ({
  page,
}) => {
  await page.goto('/');
  const link = page.locator('#experience').getByRole('link', {
    name: 'Details: Senior BMS Firmware Engineer',
  });
  await link.scrollIntoViewIfNeeded();
  await link.click();
  await page.waitForURL('**/experience#bms');
  // It travels: sample the scroll position until the role settles just below the nav.
  const seen: number[] = [];
  await expect
    .poll(
      async () => {
        seen.push(await page.evaluate(() => scrollY));
        const off = await offsetBelowNav(page, 'bms');
        return off >= 0 && off < 48;
      },
      { intervals: [50], timeout: ARRIVAL_MS },
    )
    .toBe(true);
  await expect(page.locator('#bms')).toBeFocused();
  // Entered at the top, then moved (not a jump straight from the router).
  expect(seen[0]).toBe(0);
  expect(seen.some((y) => y > 0 && y < seen.at(-1)!)).toBe(true);
});

test('the achievements anchor (trophy prop) works after a transition too', async ({ page }) => {
  await page.goto('/projects');
  await page.evaluate(() => {
    const a = document.createElement('a');
    a.href = '/experience#achievements';
    a.textContent = 'go';
    a.id = 'probe';
    document.getElementById('main')!.prepend(a);
  });
  await page.locator('#probe').click();
  await page.waitForURL('**/experience#achievements');
  await expect
    .poll(() => offsetBelowNav(page, 'achievements'), { timeout: ARRIVAL_MS })
    .toBeLessThan(48);
  expect(await offsetBelowNav(page, 'achievements')).toBeGreaterThanOrEqual(0);
  await expect(page.locator('#achievements')).toBeFocused();
});

test('the timeline line draws with scroll', async ({ page }) => {
  await page.goto('/experience');
  const tl = page.locator('.roles__timeline');
  const draw = () => tl.evaluate((e) => parseFloat(getComputedStyle(e).getPropertyValue('--draw')));
  const start = await draw();
  expect(start).toBeLessThan(0.5);
  await page.locator('#achievements').scrollIntoViewIfNeeded();
  await expect.poll(draw).toBe(1);
  await expect(page.locator('#roles .tl__node[data-reached]')).toHaveCount(ROLES.length);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the line is complete and a hash still lands below the nav', async ({ page }) => {
    await page.goto('/experience#daq');
    const draw = await page
      .locator('.roles__timeline')
      .evaluate((e) => getComputedStyle(e).getPropertyValue('--draw').trim());
    expect(draw === '' || draw === '1' || draw === '1.0000').toBe(true);
    await expect.poll(() => offsetBelowNav(page, 'daq')).toBeGreaterThanOrEqual(0);
    expect(await offsetBelowNav(page, 'daq')).toBeLessThan(48);
  });
});

test.describe('contrast over the scene', () => {
  test.use({ sceneQuality: 'auto' });

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`every text run meets AA at ${viewport.width}px`, async ({ page }) => {
      test.slow();
      await page.setViewportSize(viewport);
      await page.goto('/experience');
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      const failures: string[] = [];
      let measured = 0;
      for (let y = 0; y < height; y += viewport.height * 0.8) {
        await page.evaluate((to) => window.scrollTo({ top: to, behavior: 'instant' }), y);
        await page.waitForTimeout(1200);
        const runs = await measureContrast(page, '#main');
        measured += runs.length;
        for (const r of runs) {
          if (r.ratio < r.required) failures.push(`${y | 0}: ${r.text} ${r.ratio.toFixed(2)}`);
        }
      }
      expect(measured).toBeGreaterThan(30);
      expect(failures).toEqual([]);
    });
  }
});
