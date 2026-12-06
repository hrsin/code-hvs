/**
 * /lab/agents and /lab/ml (phase 09 T7): gated, render mock data clearly labelled as mock,
 * the timeline filters and expands, the predictor validates and predicts.
 */
import { test, expect } from './fixtures';
import { dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP } from './lab';

// The lab session cookie is Secure; see tests/e2e/lab.ts.
test.skip(dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP);

test.describe('signed out', () => {
  test('both pages redirect to login', async ({ request }) => {
    for (const path of ['/lab/agents', '/lab/ml']) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status(), path).toBe(302);
      expect(res.headers()['location'], path).toMatch(/^\/lab\/login/);
    }
  });
});

test.describe('signed in', () => {
  test.use({ labSession: true });

  test('lab home links to both demos', async ({ page }) => {
    await page.goto('/lab');
    const ai = page.locator('#lab-ai');
    await expect(ai.getByRole('link', { name: 'Agents' })).toHaveAttribute('href', '/lab/agents');
    await expect(ai.getByRole('link', { name: 'ML' })).toHaveAttribute('href', '/lab/ml');
    await expect(ai).toContainText('aiChat off');
  });

  test('agents: a mock run as a timeline; filter by kind and expand a step', async ({ page }) => {
    await page.goto('/lab/agents');
    await expect(page.locator('h1')).toHaveText('Agents');
    await expect(page.getByText('Mock data', { exact: true })).toBeVisible();
    const steps = page.locator('.agent-tl__step');
    await expect(steps).toHaveCount(7);
    // The answer is open; others start closed.
    await expect(steps.last().locator('details')).toHaveAttribute('open', '');

    await page.getByRole('button', { name: /^Tool call/ }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Showing' })).toHaveText(
      'Showing 2 steps in Tool call.',
    );
    await expect(page).toHaveURL(/\?kind=tool/);
    const visible = steps.filter({ visible: true });
    await expect(visible).toHaveCount(2);

    const first = visible.first();
    await first.locator('summary').click();
    await expect(first.getByLabel('Input')).toContainText('"prefix": "/lab"');

    await page.getByRole('button', { name: /^All/ }).click();
    await expect(steps.filter({ visible: true })).toHaveCount(7);
  });

  test('ml: the predictor validates input and shows mock output', async ({ page }) => {
    await page.goto('/lab/ml');
    await expect(page.locator('h1')).toHaveText('ML');
    const out = page.locator('[data-lap-out]');
    await expect(out).toContainText('mock');

    const length = page.getByLabel('Track length (m)');
    await length.fill('50');
    await page.getByRole('button', { name: 'Predict' }).click();
    await expect(length).toHaveAttribute('aria-invalid', 'true');
    await expect(length).toBeFocused();
    await expect(page.locator('#trackLengthM-error')).toContainText('from 200 to 5000');

    await length.fill('1100');
    await page.getByRole('button', { name: 'Predict' }).click();
    await expect(length).not.toHaveAttribute('aria-invalid', 'true');
    await expect(out.locator('.lap__time')).toHaveText(/^\d+\.\d\d s ± \d+\.\d\d$/);
    await expect(out).toContainText('not a trained model');
  });
});
