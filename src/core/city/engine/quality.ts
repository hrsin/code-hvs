// Render budgets per tier (../quality.ts picks the tier). World parts allocate for 'high', so no
// count below may be larger than high's.

export type Tier = 'high' | 'medium' | 'low';

export interface TierSpec {
  dpr: number;
  bloom: boolean;
  finish: boolean; // grain/vignette/aberration pass
  rain: number; // rain streak count
  flyers: number;
  cars: number;
  people: number;
}

export const TIERS: Record<Tier, TierSpec> = {
  high: { dpr: 1.75, bloom: true, finish: true, rain: 16000, flyers: 16, cars: 70, people: 140 },
  medium: { dpr: 1.25, bloom: true, finish: true, rain: 9000, flyers: 12, cars: 44, people: 90 },
  low: { dpr: 1, bloom: false, finish: false, rain: 4500, flyers: 8, cars: 24, people: 40 },
};
