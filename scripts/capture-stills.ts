/**
 * Dev-only: render the pictures that stand in for the city where there is no 3D,
 * `public/stills/hero-{night,day}-wide.webp` (also under the page while a `medium` city is built), and the phones' own,
 * `hero-{night,day}-tall.webp`, from the real scene at its first section. Re-run it when that view
 * changes.
 *
 *   npm run dev                                # in another terminal
 *   npm run capture:stills -- [baseUrl] [channel]   # default http://localhost:4321, bundled Chromium
 *                                              # (channel: msedge or chrome, an installed browser)
 *
 * Chromium uses the computer's GPU when it can (the flags below are Windows' D3D11; elsewhere it
 * falls back to software, which is slower but draws the same). sharp is installed with Astro.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';

const VIEWS = [
  { name: 'wide', quality: 'medium', viewport: { width: 1600, height: 900 }, scale: 1, webp: 62 },
  {
    name: 'tall',
    quality: 'phone',
    viewport: { width: 412, height: 915 },
    scale: 2,
    webp: 50,
  },
];
const base = process.argv[2] ?? 'http://localhost:4321';
mkdirSync('public/stills', { recursive: true });

const browser = await chromium.launch({
  channel: process.argv[3],
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  for (const view of VIEWS)
    for (const time of ['night', 'day'] as const) {
      const page = await browser.newPage({
        viewport: view.viewport,
        deviceScaleFactor: view.scale,
        reducedMotion: 'reduce',
      });
      await page.addInitScript((t) => localStorage.setItem('neon-deck:theme', t), time);
      await page.goto(`${base}/?quality=${view.quality}`);
      await page.waitForSelector('html[data-city="ready"]', { timeout: 180_000 });
      await page.addStyleTag({
        content:
          'body * { visibility: hidden !important; } .stage { visibility: visible !important; }',
      });
      await page.waitForTimeout(2500); // the sun's place and a few settled frames
      const webp = await sharp(await page.screenshot())
        .webp({ quality: view.webp, effort: 6 })
        .toBuffer();
      const out = `public/stills/hero-${time}-${view.name}.webp`;
      writeFileSync(out, webp);
      console.log(`${out}: ${(webp.length / 1024).toFixed(1)} KB`);
      await page.close();
    }
} finally {
  await browser.close();
}
