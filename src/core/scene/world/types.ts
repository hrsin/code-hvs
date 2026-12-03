/**
 * The contract between the runtime and the pieces of the world (sky, skyline, deck, props).
 * Each part builds its objects into `ctx.root`, so `engine.dispose()` releases them with the
 * scene graph, and exposes optional per-frame, theme and tier hooks.
 */
import type { Group, PerspectiveCamera, Scene } from 'three';
import type { Interaction } from '../interaction';
import type { AssetLoader } from '../loader';
import type { TierConfig } from '../quality';
import type { SceneData, SceneFlags, SceneTheme } from '../types';

export interface WorldContext {
  scene: Scene;
  /** Parent of everything the world adds. */
  root: Group;
  camera: PerspectiveCamera;
  theme: SceneTheme;
  tier: TierConfig;
  loader: AssetLoader;
  interaction: Interaction;
  data: SceneData;
  flags: SceneFlags;
  reducedMotion: boolean;
}

export interface WorldPart {
  /** `dt` is clamped and 0 after pauses; `t` is the engine's elapsed seconds. */
  update?(dt: number, t: number): void;
  applyTheme?(theme: SceneTheme): void;
  setTier?(tier: TierConfig): void;
  /** GPU objects outside the scene graph (render targets, pooled textures). */
  dispose?(): void;
}

/** Screen-space description of the singularity for the lensing pass (uv 0–1, y up). */
export interface LensState {
  x: number;
  y: number;
  /** Radius of the event horizon in uv units of the screen height. */
  radius: number;
  strength: number;
}
