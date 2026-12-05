/**
 * The Neon Megacity world: assembles every part (atmosphere, skyline, deck, props) under one
 * root and fans out per-frame, theme and tier calls. The runtime only talks to this.
 * Parts are built in order across several tasks (`built`), yielding between them, so building
 * the city never blocks input for long (phase 10 T3, ADR-043).
 */
import { Group } from 'three';
import { runChunked } from '@core/utils/chunked';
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
  /** Resolves once every part exists (false if disposed first). Until then calls fan out to the parts built so far. */
  built: Promise<boolean>;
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

  const parts: WorldPart[] = [];
  let disposed = false;
  const add = <P extends WorldPart>(part: P): P => {
    parts.push(part);
    return part;
  };
  // Later parts read earlier ones (skyline uniforms/buildings, the workstation group), so the
  // order is fixed; each step is one builder.
  let singularity: ReturnType<typeof createSingularity> | null = null;
  let skyline!: ReturnType<typeof createSkyline>;
  let workstation!: ReturnType<typeof createWorkstation>;
  const steps: Array<() => void> = [
    () => add(createLighting(ctx)),
    () => add(createSky(ctx)),
    () => (singularity = add(createSingularity(ctx))),
    () => (skyline = add(createSkyline(ctx))),
    () => add(createSpires(ctx, skyline.uniforms)),
    () => add(createHorizon(ctx, skyline.uniforms)),
    () => add(createStreet(ctx, skyline.uniforms)),
    () => add(createSignage(ctx, skyline.buildings)),
    () => add(createBillboards(ctx)),
    () => add(createDeck(ctx, skyline.uniforms)),
    () => (workstation = add(createWorkstation(ctx))),
    () => add(createTrophy(ctx, workstation.group)),
    () => add(createEv(ctx)),
    () => add(createLidar(ctx, skyline.buildings.flat())),
    () => add(createPcbTower(ctx)),
    () => add(createBatteryTower(ctx)),
    () => add(createCanStream(ctx)),
    () => add(createFlyers(ctx)),
    () => add(createLightCones(ctx)),
    () => add(createParticles(ctx)),
  ];
  const built = runChunked(steps, { cancelled: () => disposed });

  return {
    root,
    built,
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
    lens: (aspect) => singularity?.lens(aspect) ?? null,
    dispose() {
      disposed = true;
      for (const p of parts) p.dispose?.();
    },
  };
}
