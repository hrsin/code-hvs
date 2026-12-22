// Render budgets per tier (../quality.ts picks the tier). World parts allocate for 'high', so no
// count below may be larger than high's.

/** `phone` is any touch device; the others are steps for the rest. */
export type Tier = 'high' | 'medium' | 'low' | 'phone';

export interface TierSpec {
  dpr: number;
  /** The resolution may go down to this while frames are slow (governor.ts). */
  minDpr: number;
  /** Smooth edges with the screen's own multisampling. Only shows on tiers that draw straight to it (no `bloom`). */
  antialias: boolean;
  /** Download the photo textures and the building models (5.4 MB); otherwise the city makes its own. */
  assets: boolean;
  /** Contact shadows: the share of the picture's resolution they are worked out at. 0: none. */
  ao: number;
  bloom: boolean;
  finish: boolean; // grain/vignette/aberration pass
  rain: number; // rain streak count
  flyers: number;
  cars: number;
  people: number;
}

export const TIERS: Record<Tier, TierSpec> = {
  high: {
    dpr: 1.75,
    minDpr: 1,
    antialias: false,
    assets: true,
    ao: 0.5,
    bloom: true,
    finish: true,
    rain: 16000,
    flyers: 16,
    cars: 70,
    people: 140,
  },
  medium: {
    dpr: 1.25,
    minDpr: 0.85,
    antialias: false,
    assets: true,
    ao: 0,
    bloom: true,
    finish: true,
    rain: 9000,
    flyers: 12,
    cars: 44,
    people: 90,
  },
  low: {
    dpr: 1.25,
    minDpr: 0.8,
    antialias: true,
    assets: false,
    ao: 0,
    bloom: false,
    finish: false,
    rain: 4500,
    flyers: 8,
    cars: 24,
    people: 40,
  },
  phone: {
    dpr: 2,
    minDpr: 1.25,
    antialias: true,
    assets: false,
    ao: 0,
    bloom: false,
    finish: false,
    rain: 4500,
    flyers: 8,
    cars: 24,
    people: 40,
  },
};
