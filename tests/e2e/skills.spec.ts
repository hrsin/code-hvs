/**
 * /skills (phase 08 T4): every group and skill, "used in" links that resolve, the optional
 * constellation (toggle, decorative SVG, hover / focus tracing), the no-JS list, and AA contrast
 * over the scene with the map open.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test as plain } from '@playwright/test';
import { expect, test } from './fixtures';
import { measureContrast } from './helpers/contrast';

const SKILLS = JSON.parse(
  readFileSync(join(process.cwd(), 'src/content/skills/skills.json'), 'utf8'),
) as { groups: { label: string; items: { name: string; usedIn?: string[] }[] }[] };
const ITEMS = SKILLS.groups.flatMap((g) => g.items);

test('every group and every skill is listed; "used in" links resolve', async ({
  page,
  request,
}) => {
  await page.goto('/skills');
  await expect(page.locator('.skx__title')).toHaveText(SKILLS.groups.map((g) => g.label));
  const names = await page
    .locator('.skx__name, .skx__tags li')
    .evaluateAll((els) => els.map((e) => e.textContent!.trim()));
  expect(names.sort()).toEqual(ITEMS.map((i) => i.name).sort());

  const hrefs = await page
    .locator('.skx__link')
    .evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')!))]);
  expect(hrefs.length).toBeGreaterThan(5);
  for (const href of hrefs) {
    expect(href).not.toMatch(/lab-sample/);
    const res = await request.get(href.split('#')[0]!);
    expect(res.status(), href).toBe(200);
  }
  // CAN Bus is used in the ECU and three roles.
  const can = page.locator('.skx__item', { hasText: 'CAN Bus / DBC' });
  await expect(can.getByRole('link')).toHaveCount(4);
  await expect(can.getByRole('link', { name: 'Senior BMS Firmware Engineer' })).toHaveAttribute(
    'href',
    '/experience#bms',
  );
});

test('the constellation: toggled, decorative, traced by pointer and by list focus', async ({
  page,
}) => {
  await page.goto('/skills');
  const toggle = page.getByRole('button', { name: 'Constellation view' });
  const panel = page.locator('#skills-map');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(panel).toBeHidden();

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(panel).toBeVisible();
  await expect(panel.locator('svg')).toHaveAttribute('aria-hidden', 'true');
  const withEvidence = ITEMS.filter((i) => i.usedIn?.length).length;
  await expect(panel.locator('.sky__node--skill')).toHaveCount(withEvidence);

  // Pointer: React lights itself and its two projects.
  await panel.locator('[data-node="skill-react"] circle').hover();
  await expect(panel.locator('[data-node][data-lit]')).toHaveCount(3);
  await expect(panel.locator('[data-edge][data-lit]')).toHaveCount(2);

  // Keyboard: focusing a "used in" link traces its skill.
  await page.mouse.move(0, 0);
  await page.locator('.skx__item', { hasText: 'SQL' }).getByRole('link', { name: /Verse/ }).focus();
  await expect(panel.locator('[data-node="skill-sql"]')).toHaveAttribute('data-lit', '');
  await expect(panel.locator('[data-node][data-lit]')).toHaveCount(2);

  await toggle.click();
  await expect(panel).toBeHidden();
});

plain.describe('without JavaScript', () => {
  plain.use({ javaScriptEnabled: false });
  plain('the list is complete and the map is not offered', async ({ page }) => {
    await page.goto('/skills');
    await expect(page.locator('.skx__link').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Constellation view' })).toBeHidden();
  });
});

test.describe('contrast over the scene', () => {
  test.use({ sceneQuality: 'auto' });

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`every text run meets AA at ${viewport.width}px, map open`, async ({ page, isMobile }) => {
      test.slow();
      await page.setViewportSize(viewport);
      await page.goto('/skills');
      // A phone taps: Playwright's click() would leave a *mouse* pointer parked over the scene,
      // whose hover tooltips then pass over the text as the page scrolls (touch has no hover).
      const toggle = page.getByRole('button', { name: 'Constellation view' });
      await (isMobile ? toggle.tap() : toggle.click());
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
