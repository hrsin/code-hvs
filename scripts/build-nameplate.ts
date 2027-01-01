/**
 * Dev-only: src/ui/city/nameplate.json, how wide the words of the owner's name are in the headlines' lettering.
 * With it the server fits the name to the plate on the gates by CSS alone (Gates.astro, ADR-138).
 * Run it again when the name changes: `npm run nameplate`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { readContent } from './content.ts';

const FONT = 'node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2';
const { name } = (readContent() as { profile: { name: string } }).profile;
const words = [...new Set(name.toUpperCase().split(' '))];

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
      return { word, width: round(m.width) };
    });
  },
  { font: readFileSync(FONT).toString('base64'), words },
);
await browser.close();
writeFileSync('src/ui/city/nameplate.json', `${JSON.stringify(measured, null, 2)}\n`);
console.log(`src/ui/city/nameplate.json: ${words.join(', ')}`);
