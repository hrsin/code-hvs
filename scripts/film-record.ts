/**
 * Dev-only: records the camera's whole path through the phone's city, in 4K at 60 frames a second, once for each time of
 * day (ADR-123, ADR-127). `film-shrink.ts` makes the films for phones from it. Windows with Edge and a good graphics card.
 *
 *   npm run dev                                       # in another terminal
 *   npm run film:record -- <folder> [moods] [span]    # moods: day,dusk,night (default: all); span: 10-14, in seconds
 *
 * About 540 MB for each time of day, so the folder should not be in the project. FILM_BASE: another address of the site.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { moodsIn, openEdge, RECORDING, recordingName, writeFrames } from './film/browser.ts';
import { Mp4 } from './film/mp4.ts';

const [folder, moods, span] = process.argv.slice(2);
if (!folder) throw new Error('usage: npm run film:record -- <folder> [moods] [from-to]');
const base = process.env.FILM_BASE ?? 'http://localhost:4321';
const { width, height, fps } = RECORDING;
/** The page is 432 by 768, a phone, drawn five times as fine. */
const FINE = 5;
const [from, to] = span?.split('-').map(Number) ?? [];
if (span && !(from! >= 0 && to! > from!)) throw new Error(`"${span}" is not a span like 10-14`);

mkdirSync(folder, { recursive: true });
for (const mood of moodsIn(moods)) {
  const browser = await openEdge();
  try {
    const page = await browser.newPage({
      viewport: { width: width / FINE, height: height / FINE },
      deviceScaleFactor: FINE,
      reducedMotion: 'no-preference',
    });
    page.on('pageerror', (e) => console.error(`[page] ${e.message}`));
    // The dev server must not reload the page when a file is saved, and nothing counts as a visit.
    await page.addInitScript(() => {
      window.WebSocket = class extends EventTarget {
        send(): void {}
        close(): void {}
      } as unknown as typeof WebSocket;
    });
    await page.route('**/api/**', (r) => r.abort());
    await page.goto(`${base}/?quality=off`); // the site's own fonts and words, without its city
    await page.waitForTimeout(3000);

    const path = join(folder, recordingName(mood));
    const film = new Mp4(path, { w: width, h: height, fps });
    const finish = await writeFrames(page, film);
    await page.exposeFunction('say', (m: string) => console.log(`${mood}: ${m}`));
    await page.evaluate(
      async (o) => {
        const at = '/scripts/film/record-page.mjs';
        await (await import(/* @vite-ignore */ at)).record(o);
      },
      { mood, width, height, fps, bitrate: 60e6, from, to },
    );
    finish();
    console.log(`${path}: ${film.sizes.length} frames, ${(film.bytes / 1e6).toFixed(0)} MB`);
  } finally {
    await browser.close();
  }
}
