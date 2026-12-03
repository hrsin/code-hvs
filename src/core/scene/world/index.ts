/**
 * The Neon Megacity world: assembles every part (atmosphere, skyline, deck, props) under one
 * root and fans out per-frame, theme and tier calls. The runtime only talks to this.
 */
import { Group } from 'three';
import type { TierConfig } from '../quality';
import type { SceneTheme } from '../types';
import { createBatteryTower } from '../props/batteryTower';
import { createCanStream } from '../props/canStream';
import { createEv } from '../props/ev';
import { createFlyers } from '../props/flyers';
import { createLidar } from '../props/lidar';
import { createPcbTower } from '../props/pcbTower';
import { createTrophy } from '../props/trophy';
import { createWorkstation } from '../props/workstation';
import { createBillboards } from './billboards';
import { createDeck } from './deck';
import { createHorizon } from './horizon';
import { createLightCones } from './lightCones';
import { createLighting } from './lighting';
import { createParticles } from './particles';
import { createSingularity } from './singularity';
import { createSkyline } from './skyline';
import { createSignage } from './signage';
import { createSky } from './sky';
import { createSpires } from './spires';
import { createStreet } from './street';
import type { LensState, WorldContext, WorldPart } from './types';

export type { LensState, WorldContext } from './types';

export interface World {
  root: Group;
  update(dt: number, t: number): void;
  applyTheme(theme: SceneTheme): void;
  setTier(tier: TierConfig): void;
  lens(aspect: number): LensState | null;
  dispose(): void;
}

export function createWorld(base: Omit<WorldContext, 'root'>): World {
  const root = new Group();
  root.name = 'world';
  base.scene.add(root);
  const ctx: WorldContext = { ...base, root };

  const singularity = createSingularity(ctx);
  const skyline = createSkyline(ctx);
  const workstation = createWorkstation(ctx);
  const parts: WorldPart[] = [
    createLighting(ctx),
    createSky(ctx),
    singularity,
    skyline,
    createSpires(ctx, skyline.uniforms),
    createHorizon(ctx, skyline.uniforms),
    createStreet(ctx, skyline.uniforms),
    createSignage(ctx, skyline.buildings),
    createBillboards(ctx),
    createDeck(ctx, skyline.uniforms),
    workstation,
    createTrophy(ctx, workstation.group),
    createEv(ctx),
    createLidar(ctx, skyline.buildings.flat()),
    createPcbTower(ctx),
    createBatteryTower(ctx),
    createCanStream(ctx),
    createFlyers(ctx),
    createLightCones(ctx),
    createParticles(ctx),
  ];

  return {
    root,
    update(dt, t) {
      for (const p of parts) p.update?.(dt, t);
    },
    applyTheme(theme) {
      ctx.theme = theme;
      for (const p of parts) p.applyTheme?.(theme);
    },
    setTier(tier) {
      ctx.tier = tier;
      for (const p of parts) p.setTier?.(tier);
    },
    lens: (aspect) => singularity.lens(aspect),
    dispose() {
      for (const p of parts) p.dispose?.();
    },
  };
}
