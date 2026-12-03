/**
 * Public types of the scene engine. This file and `api.ts` are the contract every UI adapter
 * (Astro today, any framework after a port) depends on. Change them only with an ADR.
 * Pure types and constants: no three.js import, so the UI can type-check against it without
 * pulling the engine into the initial bundle.
 */

import type { SceneTheme, ThemeId } from './themes/types';

export type Vec3 = readonly [x: number, y: number, z: number];

/** `off` = no canvas at all; the UI shows the static fallback image. */
export const QUALITY_TIERS = ['high', 'medium', 'low', 'off'] as const;
export type QualityTier = (typeof QUALITY_TIERS)[number];

export const WAYPOINT_NAMES = [
  'hero',
  'projects',
  'experience',
  'skills',
  'contact',
  'lab',
  'notFound',
] as const;
export type WaypointName = (typeof WAYPOINT_NAMES)[number];

/** A named camera pose. Units are world units; `fov` is vertical, in degrees. */
export interface Waypoint {
  name: WaypointName;
  position: Vec3;
  /** Where the camera looks when no `focus` framing applies. */
  target: Vec3;
  /** Vertical field of view (degrees) on wide screens; portrait widens it (framing.ts). */
  fov: number;
  /** What the shot is about; `frameWaypoint` places it clear of the DOM text. */
  focus?: Vec3;
  /** Override the default screen spot (NDC) per layout, or `center` to look straight at target. */
  frame?: 'center' | Partial<Record<'wide' | 'portrait', readonly [number, number]>>;
}

export type { HexColor, SceneTheme, ThemeId } from './themes/types';
export { THEME_IDS } from './themes/types';

/** Feature flags the engine reads. Missing = off. */
export type SceneFlags = Partial<Record<'gyro' | 'sceneThemeSwitcher' | 'labTeaser', boolean>>;

/** Options for `setTheme`. */
export interface ThemeOptions {
  /** Blend duration in ms. Default 1200. Reduced motion always switches instantly. */
  duration?: number;
  instant?: boolean;
}

/** A featured project shown on a holographic billboard (plain data, built from content). */
export interface SceneBillboard {
  slug: string;
  title: string;
  /** One short line: the headline metric ("20x ECU processing") or, without one, the stack. */
  detail: string;
  route: string;
}

/** Content the scene displays. Core cannot read the content layer, so the UI passes it in. */
export interface SceneData {
  billboards: readonly SceneBillboard[];
}

export interface SceneOptions {
  /** Default `neonMegacity`. Other themes need the `sceneThemeSwitcher` flag. */
  theme?: SceneTheme | ThemeId;
  /** `auto` (default) detects a tier, honours `?quality=` / localStorage, then runs the FPS probe. */
  quality?: QualityTier | 'auto';
  /** When true: no drift or parallax, waypoint changes are instant cuts (the UI cross-fades). */
  reducedMotion?: boolean;
  /** Pose to start at. Default `hero`. */
  waypoint?: WaypointName;
  /**
   * Base URL holding `draco/` and `basis/` decoder folders. Default: the copies the bundler emits
   * from three (same origin, content-hashed, fetched only when a compressed asset needs them).
   */
  decoderPath?: string;
  flags?: SceneFlags;
  /** Billboard content (featured projects). Default: none. */
  data?: SceneData;
  /** Cursor hook so core never touches the cursor DOM: `target` over an interactive, else `null`. */
  setCursor?: (state: 'target' | null) => void;
}

export interface WaypointOptions {
  /** Milliseconds. Default: the `--dur-cinematic` token. Ignored under reduced motion. */
  duration?: number;
  /** GSAP ease name. Default `hvsInOut`. */
  ease?: string;
  /** Cut without flying, even when motion is allowed. */
  instant?: boolean;
}

/** Description of a clickable 3D object, mirrored by the DOM "Scene objects" list (phase 06). */
export interface InteractiveInfo {
  id: string;
  label: string;
  route?: string;
}

export interface ObjectHoverEvent {
  /** `null` when the pointer left the last hovered object. */
  object: InteractiveInfo | null;
  /** Screen position (CSS px, viewport-relative) of the hit point, for DOM tooltips. */
  x: number;
  y: number;
}

export type SceneErrorCode = 'webgl-unsupported' | 'context-lost' | 'asset' | 'internal';

export interface SceneErrorEvent {
  code: SceneErrorCode;
  message: string;
  cause?: unknown;
}

/** Event name → payload. */
export interface SceneEvents {
  /** Weighted loading progress 0–1 (assets + shader compile). Monotonic. */
  progress: { value: number };
  /** Assets loaded and shaders compiled; the first frame is on screen. */
  ready: { tier: QualityTier };
  objectHover: ObjectHoverEvent;
  objectClick: InteractiveInfo;
  /** The tier changed (explicit `setQuality` or the FPS probe downgraded it). */
  tier: { tier: QualityTier; reason: 'set' | 'probe' };
  /** Context lost/restored: the UI shows the fallback in between. */
  contextLost: Record<string, never>;
  contextRestored: Record<string, never>;
  error: SceneErrorEvent;
  /** Last event before listeners are cleared: GPU resources still counted after release (0 = no leak). */
  disposed: { geometries: number; textures: number };
}

export type SceneEventName = keyof SceneEvents;

/** Snapshot for debugging and leak checks (`renderer.info` plus FPS). */
export interface SceneStats {
  fps: number;
  tier: QualityTier;
  geometries: number;
  textures: number;
  programs: number;
  calls: number;
  triangles: number;
}

export interface SceneHandle {
  /** Fly (or cut, under reduced motion) to a named waypoint. Resolves when the camera arrives. */
  setWaypoint(name: WaypointName, opts?: WaypointOptions): Promise<void>;
  /** Place the camera along the spline through `path` (default: the landing order). 0–1. */
  scrubPath(progress: number, path?: readonly WaypointName[]): void;
  /**
   * Blend to another theme (by object or id, e.g. `setTheme('desertDune')`). Returns false when
   * the theme is unknown or gated off by the `sceneThemeSwitcher` flag.
   */
  setTheme(theme: SceneTheme | ThemeId, opts?: ThemeOptions): boolean;
  /**
   * Light scene objects from the DOM (a hovered or focused project card, a skill chip): the
   * objects' own hover effects and the rim glow, without tooltip or cursor. Ids are scene object
   * ids (`sceneObjectId()` in props/registry.ts); unknown ids are ignored; null or [] clears.
   * Replaces the previous highlight. ADR-021.
   */
  highlight(ids: string | readonly string[] | null): void;
  setQuality(tier: QualityTier): void;
  getQuality(): QualityTier;
  on<K extends SceneEventName>(event: K, cb: (payload: SceneEvents[K]) => void): () => void;
  pause(): void;
  resume(): void;
  stats(): SceneStats;
  /** Release every GPU resource and listener. The handle is inert afterwards. */
  dispose(): void;
}
