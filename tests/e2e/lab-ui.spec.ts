import { expect, test, type Page } from './fixtures';
import { dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP } from './lab';
import { scrollAsUser } from './helpers/input';

// The lab session cookie is Secure; see tests/e2e/lab.ts.
test.skip(dropsSecureCookies, NO_SECURE_COOKIES_ON_HTTP);

test.use({ labSession: true }); // /lab/ui is behind the gate

/** Collect console errors and uncaught exceptions for the whole page lifetime. */
function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

for (const width of [360, 1440]) {
  test(`/lab/ui loads with no console errors at ${width}px`, async ({ page }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width, height: 900 });
    const response = await page.goto('/lab/ui');
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveText('UI lab');
    await expect(page.getByTestId('custom-note')).toContainText('Edit button.css');
    // Instance level: tokens prop became an inline component token + behaviors attached.
    const instance = page.getByTestId('instance-button');
    await expect(instance).toHaveAttribute('style', /--btn-bg: var\(--color-accent\)/);
    await expect(instance).toHaveAttribute('data-behavior', 'ripple magnetic glitch');
    // No horizontal page scroll.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await scrollAsUser(page, 20000);
    await page.waitForTimeout(300);
    expect(errors).toEqual([]);
  });
}

test('modal opens from its trigger, traps focus and closes on Escape', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/lab/ui');
  const trigger = page.getByTestId('open-modal');
  await trigger.click();
  const dialog = page.locator('#lab-modal');
  await expect(dialog).toBeVisible();
  await expect(page.locator('.lab-head')).toHaveJSProperty('inert', true);
  await expect(page.locator('#buttons')).toHaveJSProperty('inert', true);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(errors).toEqual([]);
});

test('toast button announces into the live region', async ({ page }) => {
  await page.goto('/lab/ui');
  await page.locator('[data-lab-toast="success"]').click();
  await expect(page.locator('[data-toast-region] .toast')).toContainText('Message sent');
});
