/**
 * Dev-only: print docs/source/resume.html to public/resume.pdf (A4, tagged, one page).
 *
 *   npm run resume
 *
 * Set CHROMIUM_PATH to print with an installed Chromium where Playwright's own cannot be downloaded.
 *
 * Nothing is written unless every font loaded and the result is exactly one page, so a missing
 * `npm ci` or a line too many cannot replace the good file.
 */
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const SOURCE = new URL('../docs/source/resume.html', import.meta.url);
const OUTPUT = new URL('../public/resume.pdf', import.meta.url);

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
  const page = await browser.newPage();
  await page.goto(SOURCE.href);
  const missing = await page.evaluate(async () => {
    const faces = [...document.fonts];
    await Promise.allSettled(faces.map((face) => face.load()));
    return faces.filter((face) => face.status !== 'loaded').length;
  });
  if (missing > 0) throw new Error(`${missing} résumé font(s) did not load: run \`npm ci\`.`);

  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true });
  // Chromium writes each page object uncompressed, so they can be counted without a PDF library.
  const pages = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0;
  if (pages !== 1) throw new Error(`The résumé must be one page; this is ${pages}. Trim it.`);

  writeFileSync(OUTPUT, pdf);
  console.log(`public/resume.pdf: 1 page, ${(pdf.length / 1024).toFixed(1)} KB`);
} finally {
  await browser.close();
}
