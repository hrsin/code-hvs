import { expect, test } from './fixtures';

test.use({ labSession: true }); // a probe navigates to /lab/ui, behind the gate

test('shell: landmarks, skip link and js class', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/\bjs\b/);
  await expect(page.locator('body > header#site-header')).toHaveCount(1);
  await expect(page.locator('main#main')).toHaveCount(1);
  await expect(page.locator('body > footer')).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /code-hvs\.com\/$/);
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
});

test('shell: persisted nav keeps its DOM node across a client-side navigation', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => {
    // Tag the live node; a fresh node from the next page would not carry this property.
    (document.querySelector('#site-header') as HTMLElement & { __probe?: number }).__probe = 42;
    const a = document.createElement('a');
    a.href = '/lab/ui';
    a.id = 'probe-link';
    a.textContent = 'probe';
    document.querySelector('main')!.append(a);
  });
  await page.click('#probe-link');
  await page.waitForURL('**/lab/ui');
  await expect(page.locator('h1')).toHaveText('UI lab');
  const probe = await page.evaluate(
    () => (document.querySelector('#site-header') as HTMLElement & { __probe?: number }).__probe,
  );
  expect(probe).toBe(42);
  await expect(page.locator('html')).toHaveClass(/\bjs\b/);
});
