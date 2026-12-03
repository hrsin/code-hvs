/**
 * Landing page (phase 07). Copy is checked against the resume-derived content, not hard-coded
 * guesses: the three hero stats are the `headline` metrics 1–3 (Brief §9).
 */
import { test as plain } from '@playwright/test';
import { expect, test } from './fixtures';

const NAME = 'Harshvardhan Singh';
const STATS = [
  ['20x', 'ECU processing'],
  ['190+', 'sensor channels at 100% uptime'],
  ['Best Firmware', 'Formula Bharat 2026'],
] as const;

test.describe('hero', () => {
  test('server-rendered name, value prop, stats, CTAs and socials', async ({ page }) => {
    await page.goto('/');
    const h1 = page.locator('h1');
    await expect(h1).toHaveCount(1);
    await expect(h1).toHaveAccessibleName(NAME);
    await expect(page.locator('.hero__value')).toContainText('6-layer ECUs');

    const stats = page.locator('.hero__stats .stat');
    await expect(stats).toHaveCount(3);
    for (const [i, [value, label]] of STATS.entries()) {
      // The counter settles on the exact text; the visually-hidden copy always has it.
      await expect(stats.nth(i).locator('.stat__value')).toContainText(value, { timeout: 5000 });
      await expect(stats.nth(i).locator('.stat__label')).toHaveText(label);
    }

    await expect(page.getByRole('link', { name: 'View projects' })).toHaveAttribute(
      'href',
      '/projects',
    );
    await expect(page.getByRole('link', { name: 'Contact', exact: true }).last()).toHaveAttribute(
      'href',
      '/contact',
    );
    const socials = page.getByRole('list', { name: 'Elsewhere' }).first();
    await expect(socials.getByRole('link')).toHaveCount(3);
    await expect(page.locator('.hero__cue')).toHaveAttribute('href', '#projects');
  });

  test('the name settles to its exact text after the loader', async ({ page }) => {
    await page.goto('/');
    const visual = page.locator('h1 [aria-hidden="true"]');
    await expect(visual).toHaveText(NAME, { timeout: 5000 });
  });
});

plain.describe('hero without JavaScript', () => {
  plain.use({ javaScriptEnabled: false });

  plain('the h1 and stats are in the HTML and visible', async ({ page }) => {
    await page.goto('/');
    const h1 = page.locator('h1');
    await expect(h1).toBeVisible();
    await expect(h1).toHaveText(NAME);
    for (const [value] of STATS) {
      await expect(page.locator('.hero__stats')).toContainText(value);
    }
  });
});
