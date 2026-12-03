// @vitest-environment jsdom
import {
  Group,
  InstancedMesh,
  PerspectiveCamera,
  Scene,
  type Object3D,
  type ShaderMaterial,
} from 'three';
import { describe, expect, it } from 'vitest';
import type { InteractiveOptions } from '@core/scene/interaction';
import { createBatteryTower } from '@core/scene/props/batteryTower';
import { createCanStream } from '@core/scene/props/canStream';
import { createEv } from '@core/scene/props/ev';
import { createFlyers } from '@core/scene/props/flyers';
import { createLidar } from '@core/scene/props/lidar';
import { createPcbTower } from '@core/scene/props/pcbTower';
import { createTrophy } from '@core/scene/props/trophy';
import { TIER_CONFIG } from '@core/scene/quality';
import { neonMegacity } from '@core/scene/themes/neonMegacity';
import type { WorldContext, WorldPart } from '@core/scene/world/types';

function fakeCtx() {
  const registered = new Map<string, InteractiveOptions>();
  const ctx = {
    scene: new Scene(),
    root: new Group(),
    camera: new PerspectiveCamera(),
    theme: neonMegacity,
    tier: TIER_CONFIG.high,
    loader: {} as WorldContext['loader'],
    interaction: {
      register: (_o: Object3D, opts: InteractiveOptions) => {
        registered.set(opts.id, opts);
        return () => registered.delete(opts.id);
      },
    } as unknown as WorldContext['interaction'],
    data: { billboards: [] },
    flags: { labTeaser: false },
    reducedMotion: false,
  } satisfies WorldContext;
  return { ctx, registered };
}

const run = (p: WorldPart, frames = 40) => {
  for (let i = 0; i < frames; i++) p.update?.(0.05, i * 0.05);
};

describe('scene props', () => {
  const cases: Array<[string, (ctx: WorldContext) => WorldPart]> = [
    ['orion-ev', createEv],
    ['lidar-scanner', (c) => createLidar(c, [])],
    ['pcb-tower', createPcbTower],
    ['battery-tower', createBatteryTower],
    ['can-stream', createCanStream],
    ['trophy', (c) => createTrophy(c, c.root)],
  ];
  it.each(cases)(
    '%s registers its registry entry and survives hover, theme and tier',
    (id, make) => {
      const { ctx, registered } = fakeCtx();
      const part = make(ctx);
      const info = registered.get(id);
      expect(info?.route).toBeDefined();
      info!.onHover?.(true);
      run(part);
      info!.onHover?.(false);
      part.applyTheme?.(ctx.theme);
      part.setTier?.(TIER_CONFIG.low);
      run(part, 5);
      part.dispose?.();
    },
  );

  it('CAN hex labels fade in only while hovered', () => {
    const { ctx, registered } = fakeCtx();
    const part = createCanStream(ctx);
    let labels: InstancedMesh | undefined;
    ctx.root.traverse((o) => {
      if (o instanceof InstancedMesh && (o.material as ShaderMaterial).name === 'can-labels')
        labels = o;
    });
    run(part, 2);
    expect(labels!.visible).toBe(false);
    registered.get('can-stream')!.onHover?.(true);
    run(part, 20);
    expect(labels!.visible).toBe(true);
    expect((labels!.material as ShaderMaterial).uniforms.uOpacity!.value).toBeGreaterThan(0.9);
  });

  it('flyers are ambient (not registered) and scale with the tier', () => {
    const { ctx, registered } = fakeCtx();
    const part = createFlyers(ctx);
    expect(registered.size).toBe(0);
    const hulls = ctx.root.children.find((o): o is InstancedMesh => o instanceof InstancedMesh)!;
    const high = hulls.count;
    part.setTier?.(TIER_CONFIG.low);
    expect(hulls.count).toBeLessThan(high);
  });
});
