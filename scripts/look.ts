/**
 * Dev-only: pictures of the city from any place, for whoever changes it. Needs `npm run dev` and a graphics card.
 *
 *   npm run look -- <folder> <view> [view …]     # dusk, a computer's city, 1280 by 720
 *
 * A view is `name=T` (a place on the page's scroll) or `name=x,y,z>x,y,z` (from where, towards where).
 * LOOK_MOOD=day,dusk,night  LOOK_TIER=high|medium|low|phone  LOOK_FOV=50  FILM_BASE=the site's address.
 * Only one runs at a time on this computer: the others wait.
 */
import { closeSync, mkdirSync, openSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { moodsIn, openEdge } from './film/browser.ts';

const [folder, ...asked] = process.argv.slice(2);
if (!folder || !asked.length) throw new Error('usage: npm run look -- <folder> <name=view> …');
const base = process.env.FILM_BASE ?? 'http://localhost:4321';
const tier = process.env.LOOK_TIER ?? 'high';
const fov = Number(process.env.LOOK_FOV ?? 50);
const views = asked.map((a) => {
  const [name, place = ''] = a.split('=');
  const [from, to] = place.split('>').map((p) => p.split(',').map(Number));
  return to ? { name: name!, from: from!, to, fov } : { name: name!, T: from![0]! };
});

const LOCK = join(tmpdir(), 'code-hvs-look.lock');
const STALE = 300_000;
for (;;) {
  try {
    closeSync(openSync(LOCK, 'wx'));
    break;
  } catch {
    if (Date.now() - (statSync(LOCK, { throwIfNoEntry: false })?.mtimeMs ?? Date.now()) > STALE)
      rmSync(LOCK, { force: true });
    await wait(1000);
  }
}
const free = (): void => rmSync(LOCK, { force: true });
process.on('SIGINT', () => process.exit(1));
process.on('exit', free);

mkdirSync(folder, { recursive: true });
const LIMIT = 150_000;
setTimeout(() => {
  console.error(`gave up after ${LIMIT / 1000} s`);
  process.exit(1);
}, LIMIT).unref();
const browser = await openEdge();
try {
  const viewport = tier === 'phone' ? { width: 432, height: 768 } : { width: 1280, height: 720 };
  const page = await browser.newPage({ viewport });
  console.time('ready after');
  page.on('pageerror', (e) => console.error(`[page] ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && console.error(`[page] ${m.text()}`));
  await page.route('**/api/**', (r) => r.abort());
  await page.goto(`${base}/?quality=off`);
  const script = '/scripts/film/look-page.mjs';
  for (const mood of moodsIn(process.env.LOOK_MOOD ?? 'dusk')) {
    await page.evaluate(async ([at, o]) => (await import(/* @vite-ignore */ at)).open(o), [
      script,
      { mood, tier, far: views.some((v) => 'to' in v) },
    ] as const);
    console.timeLog('ready after', mood);
    for (const v of views) {
      const told = await page.evaluate(
        async ([at, view]) => (await import(/* @vite-ignore */ at)).look(view),
        [script, v] as const,
      );
      const file = join(folder, `${v.name}-${mood}.png`);
      writeFileSync(file, await page.screenshot());
      console.log(`${file}  ${told}`);
    }
    await page.evaluate(
      async (at) => (await import(/* @vite-ignore */ at)).close(),
      script as string,
    );
  }
} finally {
  await browser.close();
}
