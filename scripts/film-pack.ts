/**
 * Dev-only: packs the recorded clips (film-clips.ts) for a GitHub release, one archive for each time of day and size, and
 * writes their names and sums to scripts/city-films.json, which the build goes by (city-films.ts).
 *
 *   npm run film:pack -- <folder outside the project> <release>     # release: city-film-4, and so on
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pack } from './film/tar.ts';

const [folder, release] = process.argv.slice(2);
if (!folder || !release) throw new Error('usage: npm run film:pack -- <folder> <release>');
const DIR = 'public/city-video';
const take = readdirSync(DIR)
  .filter((d) => d.startsWith('take-'))
  .sort((a, b) => Number(a.slice(5)) - Number(b.slice(5)))
  .at(-1)!;
/** Loops and ways of every size: one clip missing would leave a hole in the visit. */
const names = (size: string): string[] => readdirSync(join(DIR, take, size)).sort();
const sizes = readdirSync(join(DIR, take)).sort();
const whole = names(sizes[0]!).join();
mkdirSync(folder, { recursive: true });
const sums: Record<string, string> = {};
let bytes = 0;
for (const size of sizes) {
  if (names(size).join() !== whole) throw new Error(`${size} has other clips than ${sizes[0]}`);
  const files = names(size).map((name) => ({
    name,
    data: readFileSync(join(DIR, take, size, name)),
  }));
  const tar = pack(files);
  writeFileSync(join(folder, `${size}.tar`), tar);
  sums[size] = createHash('sha256').update(tar).digest('hex');
  bytes += tar.length;
  console.log(`${size}: ${files.length} clips, ${(tar.length / 1e6).toFixed(1)} MB`);
}
writeFileSync('scripts/city-films.json', `${JSON.stringify({ release, take, sums }, null, 2)}\n`);
console.log(`${sizes.length} archives, ${(bytes / 1e6).toFixed(0)} MB, in ${folder}`);
