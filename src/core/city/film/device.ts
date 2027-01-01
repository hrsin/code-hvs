/** What the browser says about playing the film's sizes (size.ts decides). */
import { folder, type Rung, RUNGS, TAKE } from './clips';
import type { Link, Playable, View } from './size';
import type { CityMood } from '../theme';

const MOODS: readonly CityMood[] = ['day', 'dusk', 'night'];
/** Pictures a second in the film. */
const FPS = 60;
/** ms to wait for the browser's answer: the first picture matters more. */
const PATIENCE = 350;

/** The sizes the build found (astro.config.mjs): `take-4/dusk-wide-1080-hevc`. One that lacks a time of day is not offered. */
export const sizesIn = (there: readonly string[]): Rung[] =>
  RUNGS.filter((r) => MOODS.every((m) => there.includes(`${TAKE}/${folder(m, r)}`)));

/** Without an answer: what nearly every device can do. */
const guess = (rung: Rung, can: boolean): Playable => ({
  rung,
  smooth: can && Math.min(rung.w, rung.h) <= 1080,
  efficient: true,
});

async function ask(rung: Rung): Promise<Playable> {
  const can = document.createElement('video').canPlayType(rung.type) !== '';
  if (!can || !navigator.mediaCapabilities?.decodingInfo) return guess(rung, can);
  try {
    const { w: width, h: height, type: contentType, mbps } = rung;
    const video = { contentType, width, height, bitrate: mbps * 1e6, framerate: FPS };
    const says = await Promise.race([
      navigator.mediaCapabilities.decodingInfo({ type: 'file', video }),
      new Promise<null>((done) => setTimeout(done, PATIENCE, null)),
    ]);
    if (!says) return guess(rung, can);
    return { rung, smooth: says.supported && says.smooth, efficient: says.powerEfficient };
  } catch {
    return guess(rung, can);
  }
}
export const askAll = (rungs: readonly Rung[]): Promise<Playable[]> => Promise.all(rungs.map(ask));

export function readLink(): Link {
  const { connection: c } = navigator as Navigator & { connection?: Link };
  return c ? { saveData: c.saveData, effectiveType: c.effectiveType, downlink: c.downlink } : {};
}
export const readView = (): View => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio || 1 });
