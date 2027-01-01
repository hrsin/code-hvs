import { L, type Surface } from './surface';

type Tone = [number, number, number];

/** Coated sheet glass in panes: dark behind, and as bright as what it mirrors. `a` is the tint of the mirror. */
const glass = (a: Tone, rough: number, o: Partial<Surface> = {}): Surface => ({
  a,
  b: [a[0] * 0.8, a[1] * 0.8, a[2] * 0.8],
  layer: L.brushed,
  size: 7,
  rough,
  metal: 0.94,
  tone: 0.05,
  bump: 0.015,
  joint: [1.5, 1.95],
  streak: 0.1,
  wear: 0,
  clean: 0.95,
  tilt: 0.03,
  grain: 0,
  glass: true,
  ...o,
});
/** Sheet metal in panels. A little short of full metal, so that sunlit walls keep some colour of their own from every side. */
const metal = (a: Tone, rough: number, o: Partial<Surface> = {}): Surface => ({
  a,
  b: [a[0] * 0.5, a[1] * 0.5, a[2] * 0.52],
  layer: L.brushed,
  size: 2.6,
  rough,
  metal: 0.92,
  tone: 0.045,
  bump: 0.05,
  joint: [2.6, 3.9],
  streak: 0.3,
  wear: 0.25,
  clean: 0.85,
  tilt: 0.008,
  grain: 0.13,
  glass: false,
  ...o,
});

/** What the city's buildings are clad in. */
export const CLAD = {
  // glass
  smokeGlass: glass([0.3, 0.315, 0.34], 0.08),
  tealGlass: glass([0.1, 0.34, 0.35], 0.08),
  bronzeGlass: glass([0.48, 0.28, 0.135], 0.09),
  clearGlass: glass([0.5, 0.59, 0.64], 0.07),
  blackGlass: glass([0.085, 0.09, 0.104], 0.05, { joint: [1.9, 3.9] }),
  mattBlackGlass: glass([0.045, 0.046, 0.052], 0.42, {
    metal: 0.45,
    joint: [1.9, 3.9],
    tilt: 0.006,
  }),
  // steel
  brushedSteel: metal([0.4, 0.415, 0.43], 0.27, { tone: 0.07 }),
  polishedSteel: metal([0.56, 0.57, 0.585], 0.14, {
    metal: 0.95,
    tone: 0.035,
    bump: 0.05,
    grain: 0.06,
  }),
  gunmetal: metal([0.14, 0.15, 0.172], 0.3, { tone: 0.07 }),
  // aluminium
  satinAluminium: metal([0.56, 0.57, 0.575], 0.33, { metal: 0.86, tone: 0.045 }),
  brightAluminium: metal([0.64, 0.64, 0.635], 0.2, {
    metal: 0.9,
    tone: 0.035,
    bump: 0.06,
    grain: 0.06,
  }),
  champagneAluminium: metal([0.6, 0.44, 0.27], 0.27),
  roseAluminium: metal([0.6, 0.33, 0.25], 0.27),
  darkBronze: metal([0.2, 0.11, 0.06], 0.32),
  // titanium
  mattTitanium: metal([0.27, 0.245, 0.245], 0.42, { metal: 0.84 }),
  polishedTitanium: metal([0.42, 0.375, 0.385], 0.18, {
    metal: 0.94,
    tone: 0.035,
    bump: 0.06,
    grain: 0.06,
  }),
  // heated until it colours: violet, with straw where the heat was less
  heatTitanium: metal([0.27, 0.15, 0.3], 0.27, {
    metal: 0.92,
    b: [0.46, 0.24, 0.09],
    joint: [1.3, 2.6],
    clean: 0.3,
    streak: 0.9,
  }),
  // the warm trims
  bronze: metal([0.42, 0.25, 0.11], 0.34, { metal: 1, joint: [2.4, 0], wear: 0.5, clean: 0.6 }),
  copper: metal([0.55, 0.255, 0.14], 0.33, { metal: 1, joint: [2, 0], wear: 0.4, clean: 0.6 }),
  brass: metal([0.64, 0.38, 0.14], 0.26, { metal: 0.88, joint: [0, 0], wear: 0.3, clean: 0.6 }),
  gold: metal([0.68, 0.35, 0.095], 0.25, { metal: 0.85, joint: [0, 0], clean: 0.7 }),
  verdigris: metal([0.11, 0.34, 0.28], 0.36, {
    b: [0.09, 0.12, 0.085],
    layer: L.rust,
    metal: 0.62,
    tone: 0.3,
    joint: [1.8, 0],
    clean: 0.4,
  }),
  // structural steel, painted or bare
  darkSteel: metal([0.055, 0.062, 0.07], 0.46, { metal: 0.5, joint: [2.2, 1.5], wear: 0.5 }),
  blackSteel: metal([0.05, 0.052, 0.056], 0.4, { metal: 0.55, joint: [3, 3], wear: 0.45 }),
  greenSteel: metal([0.05, 0.12, 0.095], 0.48, { metal: 0.3, joint: [0, 0], wear: 0.6 }),
  galvanised: metal([0.34, 0.36, 0.37], 0.44, { layer: L.rust, tone: 0.4, joint: [1.2, 0] }),
} satisfies Record<string, Surface>;
