/**
 * Text contrast over the scene on `/` (phase 07 T7): every text run in each landing section meets
 * WCAG AA against the pixels actually behind it, with the live scene and with the fallback poster
 * (scene off). Each section is stepped through one viewport at a time so tall sections and the
 * pinned project strip are measured where the reader sees them. Method: helpers/contrast.ts.
 */
import { expect, test, type Page } from './fixtures';
import { measureContrast, type ContrastRun } from './helpers/contrast';

const SECTIONS = ['hero', 'projects', 'experience', 'skills', 'contact'] as const;
const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const;
/** The scroll camera eases in (follower rate 12/s) and reveals finish within this. */
const SETTLE_MS = 1500;

async function sweep(page: Page): Promise<(ContrastRun & { at: string })[]> {
  const failures: (ContrastRun & { at: string })[] = [];
  for (const id of SECTIONS) {
    const sel = id === 'hero' ? '[data-scene-section="hero"]' : `#${id}`;
    const { top, height } = await page
      .locator(sel)
      .evaluate((e) => {
        const r = e.getBoundingClientRect();
        return { top: r.top + scrollY, height: r.height };
      });
    const vh = page.viewportSize()!.height;
    for (let y = top; y < top + Math.max(height - vh, 0) + 1; y += vh * 0.8) {
      await page.evaluate((to) => window.scrollTo({ top: to, behavior: 'instant' }), y);
      await page.waitForTimeout(SETTLE_MS);
      const runs = await measureContrast(page, sel);
      // CONTRAST_REPORT=1 prints each section's worst margin (ratio / required), for tuning scrims.
      if (process.env.CONTRAST_REPORT) {
        const worst = runs.reduce((m, r) => Math.min(m, r.ratio / r.required), Infinity);
        console.log(`contrast ${page.viewportSize()!.width} ${id}@${y | 0} ${worst.toFixed(2)}`);
      }
      failures.push(
        ...runs.filter((r) => r.ratio < r.required).map((r) => ({ ...r, at: `${id}@${y | 0}` })),
      );
    }
  }
  return failures;
}

for (const quality of ['auto', 'off'] as const) {
  test.describe(`text contrast, scene ${quality}`, () => {
    test.use({ sceneQuality: quality });

    for (const viewport of VIEWPORTS) {
      test(`AA over the background at ${viewport.width}px`, async ({ page }) => {
        test.slow();
        test.setTimeout(240_000);
        await page.setViewportSize(viewport);
        await page.goto('/');
        const failures = await sweep(page);
        expect(failures, JSON.stringify(failures, null, 1)).toEqual([]);
      });
    }
  });
}
