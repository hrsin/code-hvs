/**
 * Dev-only: render the `off`-tier poster, `public/scene-fallback.avif`, from the real scene at the
 * hero waypoint (phase 06 T10, ADR-019). Re-run it whenever the hero look changes.
 *
 *   npm run dev                      # in another terminal
 *   node scripts/capture-fallback.ts [baseUrl]   # default http://localhost:4321
 *
 * Headless Chromium (software WebGL) loads `/?quality=high` with reduced motion, waits for the
 * scene's `ready` state, hides the page text and saves the canvas as AVIF via sharp (installed
 * with Astro's image service; not a direct dependency of this project).
 */
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';

const SIZE = { width: 1600, height: 900 };
const OUT = 'public/scene-fallback.avif';

const base = process.argv[2] ?? 'http://localhost:4321';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: SIZE, reducedMotion: 'reduce' });
  await page.addInitScript(() => sessionStorage.setItem('hvs:booted', '1'));
  await page.goto(`${base}/?quality=high`);
  await page.waitForSelector('[data-scene-state="ready"]', { timeout: 120_000 });
  await page.addStyleTag({
    // Everything but the scene (visibility inherits, so the scene subtree can opt back in).
    content:
      'body * { visibility: hidden !important; } [data-scene-root] .scene-canvas__gl, [data-scene-root] canvas { visibility: visible !important; }',
  });
  await page.waitForTimeout(1500); // a few settled frames (flyers, bloom)
  const png = await page.locator('[data-scene-root] canvas').screenshot();
  const avif = await sharp(png).avif({ quality: 50, effort: 6 }).toBuffer();
  writeFileSync(OUT, avif);
  console.log(`${OUT}: ${(avif.length / 1024).toFixed(1)} KB (${SIZE.width}×${SIZE.height})`);
} finally {
  await browser.close();
}
