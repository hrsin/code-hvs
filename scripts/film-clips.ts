/**
 * Dev-only: records the city's film in its pieces, each in every size up to 4K, straight into public/city-video/
 * (core/city/film/clips.ts says which). Windows with Edge and a good graphics card; nothing else should run meanwhile.
 *
 *   npm run dev                                          # in another terminal
 *   npm run film:clips -- [moods] [cuts] [clips]         # dusk,day,night  wide,tall  stand-0,way-0 (default: all)
 *
 * FILM_BASE: another address of the site. Then `npm run film:pack`, and DEPLOY.md, "New films of the city".
 */
import { join } from 'node:path';
import { type Cut, moodsIn, openEdge, writeFiles } from './film/browser.ts';

/** The page's size and how many times finer it is drawn: 3840 by 2160, and 2160 by 3840 as on a phone of 432 by 768. */
const PAGES = {
  wide: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, tier: 'high' },
  tall: { viewport: { width: 432, height: 768 }, deviceScaleFactor: 5, tier: 'phone' },
} as const;

const [moods, cuts, clips] = process.argv.slice(2);
const base = process.env.FILM_BASE ?? 'http://localhost:4321';
const only = clips && clips !== 'all' ? clips.split(',') : null;
for (const cut of (!cuts || cuts === 'all' ? 'wide,tall' : cuts).split(',') as Cut[])
  for (const mood of moodsIn(moods)) {
    const browser = await openEdge();
    try {
      const { tier, ...shape } = PAGES[cut];
      const page = await browser.newPage({ ...shape, reducedMotion: 'no-preference' });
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
      await page.waitForTimeout(2000);
      await writeFiles(page, (name) => join('public/city-video', `${name}.mp4`), 60);
      await page.exposeFunction('say', (m: string) => console.log(`${mood} ${cut} ${m}`));
      await page.evaluate(
        async (o) => {
          const at = '/scripts/film/clips-page.mjs';
          const m = await import(/* @vite-ignore */ at);
          await m.open(o);
          await m.record(o);
        },
        { mood, cut, tier, only },
      );
    } finally {
      await browser.close();
    }
  }
