/**
 * Brings the film of the city (ADR-126, ADR-146) from its GitHub release into public/city-video/, for the build. Vercel runs
 * it first (`buildCommand` in vercel.json). city-films.json says which archives there are, one for each time of day and
 * size, and their sums; film-pack.ts writes it. Each is taken whole and right, or left out: the page offers the sizes
 * that are there. It fails if there is none for some time of day and shape: then the site is built with the live city.
 *
 * Usage: `node scripts/city-films.ts`. Sizes that are there already are kept.
 */
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { unpack } from './film/tar.ts';

const RELEASES = 'https://github.com/hrsin/code-hvs/releases/download';
const DIR = 'public/city-video';
/** At a time: each is up to 150 MB, held in memory until its sum is known to be right. */
const LANES = 3;

export interface Films {
  release: string;
  take: string;
  /** `dusk-wide-1080-hevc` to the sum of its archive. */
  sums: Readonly<Record<string, string>>;
}

/** One size, tried twice. It gets its name only once every clip is written. */
async function bring(url: string, to: string, want: string): Promise<void> {
  const mark = `${to}.sum`;
  if (existsSync(to) && existsSync(mark) && readFileSync(mark, 'utf8') === want) return;
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(120_000) });
      if (!r.ok) throw new Error(`answered ${r.status}`);
      const tar = Buffer.from(await r.arrayBuffer());
      if (createHash('sha256').update(tar).digest('hex') !== want)
        throw new Error('is not the archive expected');
      const half = `${to}.part`;
      rmSync(half, { recursive: true, force: true });
      mkdirSync(half, { recursive: true });
      for (const { name, data } of unpack(tar)) writeFileSync(join(half, name), data);
      rmSync(to, { recursive: true, force: true });
      renameSync(half, to);
      writeFileSync(mark, want);
      return;
    } catch (e) {
      if (attempt === 2) throw new Error(`${url} ${(e as Error).message}`, { cause: e });
    }
  }
}

/** Resolves with what could not be had. */
export async function bringFilms(from: string, dir: string, films: Films): Promise<string[]> {
  const left = Object.entries(films.sums);
  const failed: string[] = [];
  const lane = async (): Promise<void> => {
    for (let next = left.shift(); next; next = left.shift()) {
      const [size, want] = next;
      await bring(`${from}/${films.release}/${size}.tar`, join(dir, films.take, size), want).catch(
        (e: Error) => void failed.push(e.message),
      );
    }
  };
  mkdirSync(join(dir, films.take), { recursive: true });
  await Promise.all(Array.from({ length: LANES }, lane));
  return failed;
}

/** Is there a film for every time of day, for computers and for phones? */
export function complete(sizes: readonly string[]): boolean {
  return ['day', 'dusk', 'night'].every((mood) =>
    ['wide', 'tall'].every((cut) => sizes.some((s) => s.startsWith(`${mood}-${cut}-`))),
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const films = JSON.parse(readFileSync('scripts/city-films.json', 'utf8')) as Films;
  const failed = await bringFilms(RELEASES, DIR, films);
  for (const f of failed) console.warn(`[city-films] ${f}`);
  const there = readdirSync(join(DIR, films.take)).filter((s) => s in films.sums);
  console.log(`[city-films] ${there.length} of ${Object.keys(films.sums).length} sizes in ${DIR}`);
  if (!complete(there)) {
    console.error('[city-films] Some have no film at all. Everybody gets the live city.');
    process.exitCode = 1;
  }
}
