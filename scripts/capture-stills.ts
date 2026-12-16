/**
 * Dev-only: render the pictures that stand in for the city where there is no 3D,
 * `public/stills/city-{night,day}.webp`, from the real scene at its first section. Re-run it when
 * that view changes.
 *
 *   npm run dev                                # in another terminal
 *   npm run capture:stills -- [baseUrl]        # default http://localhost:4321
 *
 * Chromium uses the computer's GPU when it can (the flags below are Windows' D3D11; elsewhere it
 * falls back to software, which is slower but draws the same). sharp is installed with Astro.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';

const SIZE = { width: 1600, height: 900 };
const base = process.argv[2] ?? 'http://localhost:4321';
mkdirSync('public/stills', { recursive: true });

const browser = await chromium.launch({
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  for (const time of ['night', 'day'] as const) {
    const page = await browser.newPage({ viewport: SIZE, reducedMotion: 'reduce' });
    await page.addInitScript((t) => localStorage.setItem('neon-deck:theme', t), time);
    await page.goto(`${base}/?quality=high`);
    await page.waitForSelector('html[data-city="ready"]', { timeout: 180_000 });
    await page.addStyleTag({
      content:
        'body * { visibility: hidden !important; } .stage { visibility: visible !important; }',
    });
    await page.waitForTimeout(2500); // the sun's place and a few settled frames
    const webp = await sharp(await page.screenshot())
      .webp({ quality: 62, effort: 6 })
      .toBuffer();
    const out = `public/stills/city-${time}.webp`;
    writeFileSync(out, webp);
    console.log(`${out}: ${(webp.length / 1024).toFixed(1)} KB`);
    await page.close();
  }
} finally {
  await browser.close();
}
