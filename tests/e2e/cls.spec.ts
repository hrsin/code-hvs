import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 800 } });

/** Layout shifts are recorded from the first paint (init script), across loader and navigations. */
test('no layout shift from the loader or from page transitions', async ({ page }) => {
  // The full loader plus three navigations can pass 30 s on a CI runner without a GPU.
  test.slow();
  await page.addInitScript(() => {
    const w = window as unknown as { __cls: number };
    w.__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) w.__cls += (e as unknown as { value: number }).value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  const cls = () => page.evaluate(() => (window as unknown as { __cls: number }).__cls);

  await page.goto('/'); // full first visit: loader runs
  // The loader waits for the scene build, which takes longer on a CI runner without a GPU.
  await page
    .locator('[data-loader]')
    .waitFor({ state: 'detached', timeout: process.env.CI ? 20_000 : 7000 });
  expect(await cls()).toBeLessThan(0.01);

  // Client-side navigations keep the same document, so the observer keeps counting.
  for (const label of ['Projects', 'Experience', 'Skills']) {
    await page.locator('.nav__list a', { hasText: label }).click();
    // A navigation can take several seconds when the whole suite shares the machine.
    await expect(page.locator('h1')).toHaveText(label, { timeout: 15_000 });
    await expect(page.locator('[data-transition-overlay]')).toBeHidden({ timeout: 15_000 });
  }
  const total = await cls();
  console.log(`CLS across loader + 3 navigations: ${total.toFixed(4)}`);
  expect(total).toBeLessThan(0.01);
});
