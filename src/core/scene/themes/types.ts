/**
 * The shape of a scene look (Brief §4 "Theme system"). Every colour, fog, light, sky,
 * particle and post-processing value lives in a theme file; props only read from it.
 * Pure types: no three.js import, so `../types.ts` can re-export them to the UI.
 */
import type { Vec3 } from '../types';

/** CSS-style hex colour (`#rrggbb`). Scene colours live in theme files only (Brief §4). */
export type HexColor = `#${string}`;

/** Built-in themes, addressable by id from `setTheme('desertDune')`. */
export const THEME_IDS = ['neonMegacity', 'desertDune'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export interface SceneTheme {
  id: ThemeId;
  /** Clear colour behind the sky dome (seen only at the edges / while loading). */
  background: HexColor;
  /** Gradient sky dome: zenith → horizon, plus a glowing band at the horizon. */
  sky: {
    zenith: HexColor;
    horizon: HexColor;
    band: HexColor;
    /** 0–1: height of the horizon band (fraction of the dome above the horizon). */
    bandWidth: number;
    /** Star brightness 0–1. */
    stars: number;
  };
  fog: { color: HexColor; density: number };
  /** Horizon haze sprites/cards between the skyline layers (the amber Blade-Runner dust). */
  haze: { color: HexColor; strength: number };
  ambient: { color: HexColor; intensity: number };
  /** Hemisphere fill: sky colour from above, ground bounce from below. */
  hemi: { sky: HexColor; ground: HexColor; intensity: number };
  key: { color: HexColor; intensity: number; position: Vec3 };
  /**
   * Named colours props pick from. `primary/accent/amber/success/danger` come from the design
   * tokens (one palette for DOM and scene); the rest are material colours.
   */
  palette: Record<
    | 'primary'
    | 'accent'
    | 'amber'
    | 'success'
    | 'danger'
    | 'neutral'
    | 'ivory'
    | 'iron'
    | 'brass'
    | 'concrete',
    HexColor
  >;
  /** Sign / trim colours, cycled by signage and skyline trim. */
  neon: readonly [HexColor, HexColor, HexColor, HexColor];
  /** Skyline window glow: colour, emissive strength and the share of lit windows. */
  windows: { color: HexColor; intensity: number; lit: number };
  singularity: {
    /** Outer accretion-disk colour and the hot inner edge. */
    disk: HexColor;
    core: HexColor;
    /** Emissive multiplier of the disk. */
    glow: number;
    /** Size multiplier (1 = night sky; the desert theme makes it dominant). */
    scale: number;
  };
  particles: {
    color: HexColor;
    opacity: number;
    /** 0 = drifting dust, 1 = falling rain */ rain: number;
  };
  lightCones: { color: HexColor; intensity: number };
  exposure: number;
  postfx: {
    bloom: { strength: number; radius: number; threshold: number };
    vignette: number;
    grain: number;
    chromaticAberration: number;
  };
}
