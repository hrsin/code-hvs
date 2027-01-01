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
const RELEASE = `${RELEASES}/city-film-1`;
const WIDE_RELEASE = `${RELEASES}/city-film-wide-1`;
const DIR = 'public/city-video';
export const FILMS: Readonly<Record<string, string>> = {
  'day-avc.mp4': '4e94c3de8f7074004318e6d9499a8f32cde7dc23f782cd48c9464f8c589ca249',
  'day-hevc.mp4': '4a3075b0cc0faaa97c97fa9aef499e745b02a573f7bb90523d8a8e8524ceda90',
  'dusk-avc.mp4': '0f29184bd1193702c4102542b160522fb1e6241ffc31844cd5d78657456db8e1',
  'dusk-hevc.mp4': '00756e87aad043370ef5367986c2bb92157dd950ab86e47eec91446dc71b736d',
  'night-avc.mp4': '2dfeeb160f353f1dc73fb693fa6e072d403eee4ab4292e4c2311e949558729ed',
  'night-hevc.mp4': '6170584b9ed816ebaf4fc33fd1c482b45370ea4131ea92f30c14ce8d33d21e32',
};

export const WIDE_FILMS: Readonly<Record<string, string>> = {
  'day-wide-avc.mp4': '0e87e549517f8a4e14e36bb2fa44714535a2091ec0cacdb1e63c592940738b0a',
  'day-wide-hevc.mp4': '24840b5daa8cbec53148564aaf946ae63aa26f632a20a7ea3714fbf7eeb246e8',
  'dusk-wide-avc.mp4': '05d431ddae16bae3f83c5ab34036eff3aeaf1b5e023295f0604c3ac9b888f289',
  'dusk-wide-hevc.mp4': 'b4e1549cb7497a5a75c2262d3f67ba103f0a31e4dbb037bc760c39cbbf0e11c3',
  'night-wide-avc.mp4': '664feacaf72961851dc8b52dd13a15e755760d7aabf860a09b1ccc7c2844770d',
  'night-wide-hevc.mp4': 'f8ea3938e07106eb0df8fa3dbf875c7429b70a617d89be4e451887fdfbb42cfc',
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
