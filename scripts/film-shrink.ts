/**
 * Dev-only: makes the films for phones from the 4K recordings of `film-record.ts`, with the sizes and bitrates of
 * ADR-126, and prints their sums for `city-films.ts`. Windows with Edge: its HEVC encoder is the computer's own.
 *
 * FILM_CUT=wide: from the wide recordings, for computers (ADR-136).
 *
 *   npm run film:shrink -- <folder with recordings> [moods] [output]    # output: public/city-video
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import {
  cutAsked,
  moodsIn,
  openEdge,
  recordingName,
  RECORDINGS,
  writeFrames,
} from './film/browser.ts';
import type { Mood } from './film/browser.ts';
import { Hevc } from './film/hevc.ts';
import { indexFirst, Mp4, Recording } from './film/mp4.ts';

/** A key frame each second: the page seeks in the film. HEVC's bitrate comes out about a tenth higher. */
const cut = cutAsked();
const RECORDING = RECORDINGS[cut];
const sides = (short: number, long: number) =>
  cut === 'tall' ? { width: short, height: long } : { width: long, height: short };
const KINDS = [
  { name: 'hevc', codec: 'hvc1.1.6.L123.B0', ...sides(1080, 1920), bitrate: 3e6, gop: 60 },
  { name: 'avc', codec: 'avc1.64002a', ...sides(720, 1280), bitrate: 4e6, gop: 60 },
] as const;

const [folder, moods, output = 'public/city-video'] = process.argv.slice(2);
if (!folder) throw new Error('usage: npm run film:shrink -- <folder> [moods] [output]');

/** The page's modules and the recording's frames, for this computer only. */
async function serve(recording: Recording): Promise<{ address: string; close: () => void }> {
  const server = createServer((q, r) => {
    const url = new URL(q.url!, 'http://localhost');
    const file = /^\/((?:encoding|shrink-page)\.mjs)$/.exec(url.pathname)?.[1];
    const frame = (name: string): number => Number(url.searchParams.get(name));
    if (file) {
      r.setHeader('content-type', 'text/javascript');
      r.end(readFileSync(join(import.meta.dirname, 'film', file)));
    } else if (url.pathname === '/frames') r.end(recording.frames(frame('from'), frame('to')));
    else {
      r.setHeader('content-type', 'text/html');
      r.end('<!doctype html><title>film</title>');
    }
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const { port } = server.address() as AddressInfo;
  return { address: `http://127.0.0.1:${port}`, close: () => server.close() };
}

async function make(mood: Mood, kind: (typeof KINDS)[number]): Promise<string> {
  const recording = new Recording(join(folder!, recordingName(mood, cut)));
  const site = await serve(recording);
  const browser = await openEdge();
  try {
    const page = await browser.newPage();
    await page.goto(site.address);
    const name = `${mood}${cut === 'wide' ? '-wide' : ''}-${kind.name}.mp4`;
    const path = join(output, name);
    const film = new Mp4(path, { w: kind.width, h: kind.height, fps: RECORDING.fps });
    const finish = await writeFrames(page, film, kind.name === 'hevc' ? new Hevc() : undefined);
    const { sizes, keys } = recording;
    const description = recording.description.toString('base64');
    await page.evaluate(
      async ([from, to]) => {
        const at = '/shrink-page.mjs';
        await (await import(/* @vite-ignore */ at)).shrink(from, to);
      },
      [{ ...RECORDING, sizes, keys, description }, kind] as const,
    );
    finish();
    const ready = indexFirst(readFileSync(path));
    writeFileSync(path, ready);
    console.log(`${path}: ${film.sizes.length} frames, ${(ready.length / 1e6).toFixed(1)} MB`);
    return `  '${name}': '${createHash('sha256').update(ready).digest('hex')}',`;
  } finally {
    await browser.close();
    site.close();
    recording.close();
  }
}

mkdirSync(output, { recursive: true });
const sums: string[] = [];
for (const mood of moodsIn(moods)) for (const kind of KINDS) sums.push(await make(mood, kind));
console.log(`\nFor FILMS in scripts/city-films.ts:\n${sums.join('\n')}`);
