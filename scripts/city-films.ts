/**
 * Brings the films of the city (ADR-126) from their GitHub release into public/city-video/, for the build.
 * Vercel runs it first (`buildCommand` in vercel.json) and shows phones the film only if it succeeds: all six files,
 * each exactly the one named here. Otherwise the site is built with the live city.
 *
 * The wide films for weaker computers (ADR-137) come too, all of them or none: without them those get the live city.
 *
 * New recordings: docs/DEPLOY.md, "New films of the city".
 *
 * Usage: `node scripts/city-films.ts`. Files that are there already and right are kept.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const RELEASES = 'https://github.com/hrsin/code-hvs/releases/download';
const RELEASE = `${RELEASES}/city-film-2`;
const WIDE_RELEASE = `${RELEASES}/city-film-wide-2`;
const DIR = 'public/city-video';
export const FILMS: Readonly<Record<string, string>> = {
  'day-avc.mp4': '73e7ba6ab15ca0f31dd342537ccf3b2579349ad4109a486968e6cc9a48c1984f',
  'day-hevc.mp4': '422cde5f0e355a49e0d4b8ce97aad4657b3242f3ae327451adf406bbf62ece6c',
  'dusk-avc.mp4': 'ffc9c69a3bd7fffdb1fbdadd84b4f686b6d79c300b980666660f3ff3b65af94d',
  'dusk-hevc.mp4': 'c77189f600ad7edcd65a7c290973bff9afddfd622455f6d1aadf420f54de0569',
  'night-avc.mp4': '53a6857fc5042e63a81331edf8a8984d81fbfb3510235faa66f71146599ea32f',
  'night-hevc.mp4': 'afae53e6426e0fcad11079cc86cb5d3218339c1c09189277d557f1094425d5b7',
};

export const WIDE_FILMS: Readonly<Record<string, string>> = {
  'day-wide-avc.mp4': 'fe90d02025c42b5ee463f552b128649656e7f703eb1d9489b47aff70bb30a3ed',
  'day-wide-hevc.mp4': '0d9326b30f2d5ed0bdc686ddc422c9bd287ee351c7a473ecebb57bc97e681da9',
  'dusk-wide-avc.mp4': '262d58a91b32f42226279bb2e3c9a2bb44eb820c774725e0b7eb653230f803fd',
  'dusk-wide-hevc.mp4': '5c560de220a7b21a01d1ffeb24192a24c99ed85903b7872e2a8c8293fd08b223',
  'night-wide-avc.mp4': 'aae3efd28f92df31eb0aadaa69fafccc605207b3529db60e53ee80ea9ec98001',
  'night-wide-hevc.mp4': 'c9a219910d9162b6b28f1267c973fc2c43127013013601dbccffbb24def3c269',
};

const sum = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex');

/** One file, tried twice. Nothing is written that is not the file asked for. */
async function bring(url: string, to: string, want: string): Promise<void> {
  if (existsSync(to) && sum(readFileSync(to)) === want) return;
  rmSync(to, { force: true });
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!r.ok) throw new Error(`answered ${r.status}`);
      const b = new Uint8Array(await r.arrayBuffer());
      if (sum(b) !== want) throw new Error('is not the file expected');
      writeFileSync(to, b);
      return;
    } catch (e) {
      if (attempt === 2) throw new Error(`${url} ${(e as Error).message}`, { cause: e });
    }
  }
}

export async function bringFilms(
  from: string,
  dir: string,
  films: Readonly<Record<string, string>>,
): Promise<void> {
  mkdirSync(dir, { recursive: true });
  const all = await Promise.allSettled(
    Object.entries(films).map(([name, want]) => bring(`${from}/${name}`, join(dir, name), want)),
  );
  const failed = all.find((r) => r.status === 'rejected');
  if (failed) throw failed.reason;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await bringFilms(RELEASE, DIR, FILMS);
    console.log(`[city-films] ${Object.keys(FILMS).length} films in ${DIR}`);
  } catch (e) {
    console.error(`[city-films] ${(e as Error).message}. Phones get the live city.`);
    process.exitCode = 1;
  }
  try {
    await bringFilms(WIDE_RELEASE, DIR, WIDE_FILMS);
    console.log(`[city-films] ${Object.keys(WIDE_FILMS).length} wide films in ${DIR}`);
  } catch (e) {
    // Not a failure: phones must not lose their film over it. Some of them would look like all to the page.
    for (const name of Object.keys(WIDE_FILMS)) rmSync(join(DIR, name), { force: true });
    console.warn(`[city-films] ${(e as Error).message}. Weaker computers get the live city.`);
  }
}
