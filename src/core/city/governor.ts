/**
 * Keeps the city smooth for the whole visit, not just its first seconds: the sections differ about twofold in cost.
 * Fewer pixels first, as that is what the card's time goes on; when they are not enough, a lighter tier, at full
 * sharpness again. Pure: the engine feeds it frame times and does what it says.
 */
import { createSharpness, downgrade } from './quality';
import type { Tier } from './engine/quality';

export interface Change {
  tier: Tier;
  /** The pixel ratio to draw at. */
  dpr: number;
}

export interface Governor {
  /** Feed each frame's delta (s). Returns what to change to, or null to go on as it is. */
  feed(dt: number): Change | null;
}

/**
 * The frame rate to hold. A device that has reached 57 has a 60 Hz screen or better, on which 50 stutters. Until then
 * 48: a 50 Hz screen would never be fast enough otherwise. Phones, with less to spare, keep to 45.
 */
const MIN_FPS = { proven: 54, unknown: 48, phone: 45 };

/** Below this the city is a slide show: go on to a lighter tier even if the last one brought little. */
const HOPELESS = 24;

export function createGovernor(
  start: Tier,
  /** The highest and lowest pixel ratio of a tier on this screen. */
  range: (tier: Tier) => { max: number; min: number },
): Governor {
  let tier = start;
  let proven = false;
  let time = 0;
  let frames = 0;
  const minFps = () =>
    tier === 'phone' ? MIN_FPS.phone : proven ? MIN_FPS.proven : MIN_FPS.unknown;
  const watch = () => createSharpness({ ...range(tier), minFps });
  let sharpness = watch();
  let before = 0; // the frame rate that led to the last lighter tier
  let settled = false;
  return {
    feed(dt) {
      if (settled) return null;
      time += dt;
      frames += 1;
      if (time >= 1) {
        proven ||= frames / time >= 57;
        time = frames = 0;
      }
      const dpr = sharpness.feed(dt);
      const slow = sharpness.stuck;
      const next = downgrade(tier);
      if (slow === null || next === tier) return dpr === null ? null : { tier, dpr };
      if (before > 0 && slow < before * (proven ? 1.04 : 1.15) && slow >= HOPELESS) {
        // Lighter work brought nothing: a power saver's cap or another program, not the city. Full sharpness, for good.
        // (On a device that has done 60 even a small gain is a gain: a cap would leave it exactly where it was.)
        settled = true;
        return { tier, dpr: range(tier).max };
      }
      before = slow;
      tier = next;
      sharpness = watch();
      return { tier, dpr: range(tier).max };
    },
  };
}
