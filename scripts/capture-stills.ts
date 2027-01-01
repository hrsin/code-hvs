/**
 * Dev-only: the pictures that stand in for the city where there is no 3D, and under the page while it is built:
 * `public/stills/<stop>-<day|dusk|night>-<wide|tall>.webp` (ui/Still.tsx). Each stop is drawn by the real scene, alone.
 * Run it again when the city changes, and `npm run mist` after it. Windows with Edge and a graphics card.
 *
 *   npm run dev                            # in another terminal
 *   npm run capture:stills -- [moods]      # day,dusk,night (default: all). FILM_BASE: another address of the site
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { holdRest } from '../src/core/city/halcyon/camera/holds.ts';
import { moodsIn, openEdge } from './film/browser.ts';

const STOPS = ['hero', 'experience', 'projects', 'skills', 'contact'];
const SHAPES = [
  { shape: 'wide', tier: 'medium', viewport: { width: 1920, height: 1080 }, fine: 1, webp: 62 },
  { shape: 'tall', tier: 'phone', viewport: { width: 450, height: 800 }, fine: 2, webp: 58 },
];
const base = process.env.FILM_BASE ?? 'http://localhost:4321';
const script = '/scripts/film/look-page.mjs';
mkdirSync('public/stills', { recursive: true });

const browser = await openEdge();
try {
  for (const { shape, tier, viewport, fine, webp } of SHAPES) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: fine });
    await page.route('**/api/**', (r) => r.abort());
    await page.goto(`${base}/?quality=off`);
    for (const mood of moodsIn(process.argv[2])) {
      await page.evaluate(async ([at, o]) => (await import(/* @vite-ignore */ at)).open(o), [
        script,
        { mood, tier, far: false, fine: true },
      ] as const);
      for (const [i, stop] of STOPS.entries()) {
        await page.evaluate(async ([at, T]) => (await import(/* @vite-ignore */ at)).look({ T }), [
          script,
          holdRest(i),
        ] as const);
        const picture = await sharp(await page.screenshot())
          .webp({ quality: webp, effort: 6 })
          .toBuffer();
        const out = `public/stills/${stop}-${mood}-${shape}.webp`;
        writeFileSync(out, picture);
        console.log(`${out}: ${(picture.length / 1024).toFixed(0)} KB`);
      }
      await page.evaluate(
        async (at) => (await import(/* @vite-ignore */ at)).close(),
        script as string,
      );
    }
    await page.close();
  }
} finally {
  await browser.close();
}
