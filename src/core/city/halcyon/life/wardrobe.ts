/** What people wear, and the colours it comes in. */

type RGB = [number, number, number];

export const COATS: RGB[] = [
  [0.09, 0.08, 0.075],
  [0.22, 0.13, 0.07],
  [0.17, 0.15, 0.11],
  [0.05, 0.09, 0.14],
  [0.17, 0.03, 0.025],
  [0.06, 0.13, 0.11],
  [0.22, 0.13, 0.03],
  [0.11, 0.11, 0.12],
  [0.3, 0.26, 0.19],
  [0.12, 0.05, 0.12],
];

export const LEGS: RGB[] = [
  [0.045, 0.045, 0.05],
  [0.09, 0.07, 0.05],
  [0.03, 0.04, 0.065],
  [0.13, 0.11, 0.085],
  [0.06, 0.035, 0.025],
  [0.075, 0.08, 0.075],
];

export const OVERALLS: RGB[] = [
  [0.42, 0.07, 0.03],
  [0.05, 0.08, 0.13],
];

export const SKINS: RGB[] = [
  [0.52, 0.32, 0.22],
  [0.36, 0.2, 0.12],
  [0.2, 0.105, 0.06],
  [0.1, 0.05, 0.032],
  [0.6, 0.4, 0.3],
];

/** Things not everybody has, as bits of one number. */
export const HAS = { skirt: 1, hat: 2, bag: 4, brolly: 8, bob: 16, overalls: 32 } as const;
