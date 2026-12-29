/** Edge with this computer's video encoders, and what the pages in this folder hand to the scripts. */
import { chromium, type Browser, type Page } from 'playwright';
import type { Hevc } from './hevc.ts';
import type { Mp4 } from './mp4.ts';

export const MOODS = ['day', 'dusk', 'night'] as const;
export type Mood = (typeof MOODS)[number];
/** The 4K recordings. The films for phones are made from them. */
export const RECORDING = { width: 2160, height: 3840, fps: 60 } as const;
export const recordingName = (mood: Mood): string => `code-hvs-city-phone-4k60-${mood}.mp4`;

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

/** Writes what the page encodes into `film`. Returns what ends the film, once the page is done. */
export async function writeFrames(page: Page, film: Mp4, hevc?: Hevc): Promise<() => void> {
  let header: Buffer | null = null;
  await page.exposeFunction('sink', (frames: Frame[]) => {
    for (const f of frames) {
      const raw = Buffer.from(f.data, 'base64');
      film.add(hevc ? hevc.frame(raw) : raw, f.key);
      if (f.description) header ??= Buffer.from(f.description, 'base64');
    }
  });
  return () => {
    const description = hevc ? hevc.description() : header;
    if (!description) throw new Error('the encoder gave no header');
    film.end(hevc ? 'hevc' : 'avc', description);
  };
}
