import { globSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The sizes of the city's film that are there (ADR-146), as `take-4/dusk-wide-1080-hevc`. They are not in git, so the
 * page is told when it is built (astro.config.mjs) and never asks the server. A folder that lacks a clip the others of its
 * take have is left out.
 */
export function filmFolders(films = 'public/city-video'): string[] {
  const clips = globSync('*/*/*.mp4', { cwd: films })
    .filter((f) => statSync(join(films, f)).size > 0)
    .map((f) => f.replaceAll('\\', '/').split('/'));
  return [...new Set(clips.map(([take, size]) => `${take}/${size}`))].filter((dir) => {
    const [take, size] = dir.split('/');
    const whole = new Set(clips.filter((c) => c[0] === take).map((c) => c[2])).size;
    const has = clips.filter((c) => c[0] === take && c[1] === size).length;
    if (has < whole) console.warn(`[city-film] ${dir} has ${has} of ${whole} clips: left out`);
    return has === whole;
  });
}
