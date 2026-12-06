import { expect, test } from '@playwright/test';
import { clickNav } from './helpers/input';

// The loader's own timing is tested with the scene off (its scene wait is covered in
// scene-canvas.spec.ts), so software WebGL in parallel workers can't skew the clock.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('hvs:quality', 'off');
    } catch {
      // storage blocked: the scene stays on, timings still within budget
    }
  });
});

test('first visit: loader shows, main is busy, then it leaves within 6s and the h1 is visible', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const started = Date.now();
  await page.goto('/');
  // The hero h1 is server-rendered underneath the loader (LCP is not blocked).
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('[data-loader]')).toBeVisible();
  await expect(page.locator('main')).toHaveAttribute('aria-busy', 'true');
  await page.locator('[data-loader]').waitFor({ state: 'detached', timeout: 6000 });
  const elapsed = Date.now() - started;
  expect(elapsed).toBeGreaterThanOrEqual(1200);
  expect(elapsed).toBeLessThan(6000 + 1500);
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy', /.*/);
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('html')).not.toHaveAttribute('data-scroll-lock', '');
  expect(errors).toEqual([]);
});

test('Skip ends the loader immediately', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-loader-skip]').click();
  await page.locator('[data-loader]').waitFor({ state: 'detached', timeout: 1500 });
  await expect(page.locator('h1')).toBeVisible();
});

test('repeat visit in the same session plays the short version', async ({ page }) => {
  // This checks the short-loader policy (400ms minimum, < 1.2s), not scene boot: with six workers
  // rendering software WebGL the scene's progress alone can hold the loader past 1.2s.
  // Scene-gated boot progress is covered by scene-canvas.spec.ts.
  // Timed in the page (navigation start → `hvs:loader-done`), so the test runner's own reload
  // overhead under a loaded machine is not counted.
  await page.addInitScript(() => {
    localStorage.setItem('hvs:quality', 'off');
    document.addEventListener('hvs:loader-done', () => {
      (window as unknown as { __loaderDoneAt: number }).__loaderDoneAt = performance.now();
    });
  });
  await page.goto('/');
  await page.locator('[data-loader]').waitFor({ state: 'detached', timeout: 6000 });
  await page.reload();
  await expect(page.locator('[data-loader]')).toHaveAttribute('data-loader-state', 'short');
  await page.locator('[data-loader]').waitFor({ state: 'detached', timeout: 2000 });
  const { doneAt, loadEnd } = await page.evaluate(() => ({
    doneAt: (window as unknown as { __loaderDoneAt: number }).__loaderDoneAt,
    loadEnd: (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming)
      .loadEventEnd,
  }));
  // The loader's own share stays under 1.2s (≈ 0.8s measured alone: 400ms minimum + exit); the
  // full loader (1.2s minimum + exit) would fail this. Counted from `load`, because with six
  // workers on the machine `load` itself can land a second late.
  expect(doneAt - loadEnd).toBeLessThan(1200);
});

test('client-side navigation never shows the loader', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-loader]').waitFor({ state: 'detached', timeout: 6000 });
  await clickNav(page, 'Skills');
  await page.waitForURL('**/skills');
  await expect(page.locator('[data-loader]')).toHaveCount(0);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the loader only fades: no shutter movement', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __moved: boolean };
      w.__moved = false;
      new MutationObserver((records) => {
        for (const r of records) {
          const el = r.target as HTMLElement;
          if (
            el.matches?.('[data-loader-shutter]') &&
            /translate|matrix/.test(el.style.transform)
          ) {
            w.__moved = true;
          }
        }
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['style'] });
    });
    await page.goto('/');
    await page.locator('[data-loader]').waitFor({ state: 'detached', timeout: 6000 });
    expect(await page.evaluate(() => (window as unknown as { __moved: boolean }).__moved)).toBe(
      false,
    );
    await expect(page.locator('h1')).toBeVisible();
  });
});

test.describe('no JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the loader never appears and content is visible', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-loader]')).toBeHidden();
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('html')).toHaveClass(/no-js/);
  });
});
