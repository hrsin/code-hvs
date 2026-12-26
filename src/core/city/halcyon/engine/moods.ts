import { Color, Vector3 } from 'three/webgpu';
/** Every value that changes with the time of day. Colours are linear, light is in scene units (exposure is applied last). */
export interface Mood {
  sunDir: [number, number, number];
  sun: [number, number, number];
  sunPower: number;
  zenith: [number, number, number];
  horizon: [number, number, number];
  glow: [number, number, number];
  cloudLit: [number, number, number];
  cloudShade: [number, number, number];
  cloudCover: number;
  haze: [number, number, number];
  hazeSun: [number, number, number];
  hazeDensity: number;
  mist: [number, number, number];
  mistDensity: number;
  street: [number, number, number];
  lamps: number;
  lit: number;
  sky: number;
  exposure: number;
  wet: number;
  shaft: number;
  stars: number;
  /** Rain on the apartment window, and over The Works. */
  rain: number;
  /** Strength of the lamps over the workshop deck and in the room. */
  indoor: number;
  /** The hologram: how strong it is, how much sky it holds back, and the light it throws on the air and the city. */
  herald: [number, number, number];
  cool: [number, number, number]; // tint of sky light on the city: rosy clouds would otherwise paint every wall salmon
}
export type MoodName = 'dusk' | 'day' | 'night';
export const MOODS: Record<MoodName, Mood> = {
  dusk: {
    // low sun behind the viewer's right shoulder: it rakes the upper floors and leaves the canyon to the street light
    sunDir: [0.74, 0.115, 0.46],
    sun: [1.0, 0.52, 0.34],
    sunPower: 6,
    zenith: [0.01, 0.13, 0.2],
    horizon: [0.3, 0.32, 0.4],
    glow: [1.0, 0.56, 0.3],
    cloudLit: [2.5, 1.42, 0.8],
    cloudShade: [0.075, 0.125, 0.215],
    cloudCover: 0.5,
    haze: [0.08, 0.102, 0.19],
    hazeSun: [0.52, 0.33, 0.21],
    hazeDensity: 1 / 1500,
    mist: [3.1, 1.6, 0.45],
    mistDensity: 1 / 900,
    street: [1.25, 0.72, 0.3],
    lamps: 1,
    lit: 0.3,
    sky: 2.3,
    exposure: 0.9,
    wet: 0,
    shaft: 0.22,
    stars: 0,
    rain: 0.65,
    indoor: 0.8,
    herald: [2.5, 0.62, 1.4],
    cool: [0.6, 0.95, 1.35],
  },
  day: {
    sunDir: [0.62, 0.66, 0.42],
    sun: [1.0, 0.9, 0.76],
    sunPower: 11,
    zenith: [0.045, 0.24, 0.6],
    horizon: [0.4, 0.72, 0.92],
    glow: [0.9, 0.85, 0.75],
    cloudLit: [2.7, 2.65, 2.5],
    cloudShade: [0.42, 0.52, 0.66],
    cloudCover: 0.36,
    haze: [0.27, 0.47, 0.64],
    hazeSun: [0.74, 0.74, 0.68],
    hazeDensity: 1 / 3400,
    mist: [0.52, 0.6, 0.64],
    mistDensity: 1 / 900,
    street: [0.5, 0.42, 0.34],
    lamps: 0,
    lit: 0.04,
    sky: 1.7,
    exposure: 0.8,
    wet: 0,
    shaft: 0.16,
    stars: 0,
    rain: 0,
    indoor: 0.42,
    herald: [1.15, 0.8, 0.15],
    cool: [1, 1, 1],
  },
  night: {
    sunDir: [-0.45, 0.6, 0.5],
    sun: [0.35, 0.5, 1.0],
    sunPower: 0.5,
    zenith: [0.004, 0.012, 0.036],
    horizon: [0.018, 0.05, 0.14],
    glow: [0.05, 0.1, 0.25],
    cloudLit: [0.13, 0.2, 0.4],
    cloudShade: [0.03, 0.028, 0.044],
    cloudCover: 0.5,
    haze: [0.01, 0.028, 0.08],
    hazeSun: [0.022, 0.052, 0.13],
    hazeDensity: 1 / 1900,
    mist: [2.3, 1.02, 0.24],
    mistDensity: 1 / 900,
    street: [0.8, 0.38, 0.12],
    lamps: 1.1,
    lit: 0.36,
    sky: 1.9,
    exposure: 1.3,
    wet: 0.45,
    shaft: 0.5,
    stars: 1,
    rain: 1,
    indoor: 1,
    herald: [1.75, 0.62, 1.4],
    cool: [0.9, 1, 1.1],
  },
};
export const col = (c: [number, number, number]) => new Color().setRGB(...c);
export const dir = (c: [number, number, number]) => new Vector3(...c).normalize();
