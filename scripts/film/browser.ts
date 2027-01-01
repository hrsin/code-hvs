/** Edge with this computer's video encoders, and what the pages in this folder hand to the scripts. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { Hevc } from './hevc.ts';
import { indexFirst, Mp4 } from './mp4.ts';

export const MOODS = ['day', 'dusk', 'night'] as const;
export type Mood = (typeof MOODS)[number];
export type Cut = 'tall' | 'wide';
/** `day,night`, or nothing for all three. */
export function moodsIn(arg: string | undefined): Mood[] {
  if (!arg || arg === 'all') return [...MOODS];
  return arg.split(',').map((m) => {
    if (!MOODS.includes(m as Mood)) throw new Error(`"${m}" is not one of ${MOODS.join(', ')}`);
    return m as Mood;
  });
}

export const openEdge = (): Promise<Browser> =>
  chromium.launch({
    channel: 'msedge',
    args: [
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--enable-unsafe-webgpu',
      '--force_high_performance_gpu',
      '--enable-features=PlatformHEVCEncoderSupport',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
    ],
  });

interface Frame {
  data: string;
  key: boolean;
  description: string | null;
}

export interface Target {
  w: number;
  h: number;
  codec: 'avc' | 'hevc';
}
/**
 * Writes what the page encodes: a file at `path` for each name the page opens. `done` ends one, with its index first, so that
 * a browser can play it while it loads, and says how large it is.
 */
export async function writeFiles(page: Page, path: (name: string) => string, fps: number) {
  const files = new Map<string, { film: Mp4; header: Buffer | null; to: Target; hevc?: Hevc }>();
  await page.exposeFunction('openFile', (name: string, to: Target) => {
    mkdirSync(dirname(path(name)), { recursive: true });
    const film = new Mp4(path(name), { w: to.w, h: to.h, fps });
    files.set(name, { film, header: null, to, ...(to.codec === 'hevc' && { hevc: new Hevc() }) });
  });
  await page.exposeFunction('sink', (name: string, frames: Frame[]) => {
    const f = files.get(name)!;
    for (const x of frames) {
      const raw = Buffer.from(x.data, 'base64');
      f.film.add(f.hevc ? f.hevc.frame(raw) : raw, x.key);
      if (x.description) f.header ??= Buffer.from(x.description, 'base64');
    }
  });
  await page.exposeFunction('closeFile', (name: string): number => {
    const { film, header, to, hevc } = files.get(name)!;
    files.delete(name);
    const description = hevc ? hevc.description() : header;
    if (!description) throw new Error('the encoder gave no header');
    film.end(to.codec, description);
    const ready = indexFirst(readFileSync(path(name)));
    writeFileSync(path(name), ready);
    return ready.length;
  });
}
