/**
 * Dev-only: src/ui/city/nameplate.json, how wide and high the words of the owner's name are in the opening's lettering.
 * With it the server places the name in the mist by CSS alone, where the opening will draw it (Nameplate.astro, ADR-106).
 * Run it again when the name changes: `npm run nameplate`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { nameWords } from '../src/core/city/opening/lockup.ts';
import { readContent } from './content.ts';

const FONT = 'node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2';
const { name } = (readContent() as { profile: { name: string } }).profile;
const words = [...new Set([...nameWords(name, false), ...nameWords(name, true)])];

const browser = await chromium.launch();
const page = await browser.newPage();
const measured = await page.evaluate(
  async ({ font, words }) => {
    const face = new FontFace('Name', `url(data:font/woff2;base64,${font})`, {
      weight: '100 900',
      stretch: '62% 125%',
    });
    document.fonts.add(await face.load());
    const pen = document.createElement('canvas').getContext('2d')!;
    pen.font = '900 expanded 100px Name';
    const round = (v: number) => Math.round(v * 100) / 100;
    return words.map((word) => {
      const m = pen.measureText(word);
      return {
        word,
        width: round(m.width),
        cap: round(m.actualBoundingBoxAscent),
        // from the top of a line as high as the letters' size to their foot
        foot: round((100 + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2),
      };
    });
  },
  { font: readFileSync(FONT).toString('base64'), words },
);
await browser.close();
writeFileSync('src/ui/city/nameplate.json', `${JSON.stringify(measured, null, 2)}\n`);
console.log(`src/ui/city/nameplate.json: ${words.join(', ')}`);
