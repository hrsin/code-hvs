import type { AssetLoader, AssetLoaderOptions } from '@core/scene/loader';
import type { DeviceSignals } from '@core/scene/quality';
import { Group, Texture } from 'three';
import { mountScene } from '@core/scene/runtime';
import type { QualityTier, SceneOptions } from '@core/scene/types';
import { describe, expect, it, vi } from 'vitest';
import { createFakeRenderer } from '../../helpers/fakeRenderer';

const DESKTOP: DeviceSignals = { webgl2: true, cores: 12, memory: 8, gpu: 'RTX' };

function mount(
  options: SceneOptions = {},
  {
    signals = DESKTOP,
    override = null,
  }: { signals?: DeviceSignals; override?: QualityTier | null } = {},
) {
  const fake = createFakeRenderer();
  const handle = mountScene(document.createElement('canvas'), options, {
    createRenderer: () => fake.renderer,
    createLoader: stubLoader,
    postfx: false,
    signals: () => signals,
    override: () => override,
  });
  return { fake, handle };
}

/** Resolves every asset at once; compile reports 1. */
function stubLoader(_r: unknown, opts: AssetLoaderOptions): AssetLoader {
  return {
    gltf: () => Promise.resolve({ scene: new Group() } as never),
    texture: () => Promise.resolve(new Texture()),
    ktx2: () => Promise.resolve(new Texture()),
    settled: () => Promise.resolve(),
    compile: () => {
      opts.onProgress?.(1);
      return Promise.resolve();
    },
    progress: () => 1,
    dispose: vi.fn(),
  };
}

/**
 * Let the async ready chain (world build → settled → compile) run; the loop only starts after
 * it. The world build may yield a macrotask between parts (ADR-043), so drain both queues.
 */
async function compiled() {
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 0));
    await Promise.resolve();
  }
}

/** Compile, then draw two frames. */
async function untilReady(fake: ReturnType<typeof createFakeRenderer>) {
  await compiled();
  fake.loop()!(0);
  fake.loop()!(16);
}

const tick = () => Promise.resolve();

describe('mountScene', () => {
  it('emits progress then ready, and disposes cleanly', async () => {
    const { fake, handle } = mount();
    const order: string[] = [];
    handle.on('progress', () => order.push('progress'));
    handle.on('ready', () => order.push('ready'));
    const disposed = vi.fn();
    handle.on('disposed', disposed);
    await untilReady(fake);
    expect(order).toEqual(['progress', 'ready']);
    expect(handle.stats().geometries).toBeGreaterThan(0);
    handle.dispose();
    expect(fake.live.geometries.size).toBe(0);
    expect(disposed).toHaveBeenCalledWith({ geometries: 0, textures: 0 });
  });

  it('reports webgl-unsupported and returns an inert handle when the renderer throws', async () => {
    const handle = mountScene(
      document.createElement('canvas'),
      {},
      {
        createRenderer: () => {
          throw new Error('no webgl2');
        },
        signals: () => DESKTOP,
        override: () => null,
      },
    );
    const onError = vi.fn();
    handle.on('error', onError);
    await tick();
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: 'webgl-unsupported' }));
    expect(handle.getQuality()).toBe('off');
  });

  it('missing WebGL2 → off with an error; chosen off → off without one', async () => {
    const a = mount({}, { signals: { webgl2: false } });
    const errA = vi.fn();
    a.handle.on('error', errA);
    const b = mount({ quality: 'off' });
    const errB = vi.fn();
    b.handle.on('error', errB);
    await tick();
    expect(a.handle.getQuality()).toBe('off');
    expect(errA).toHaveBeenCalled();
    expect(b.handle.getQuality()).toBe('off');
    expect(errB).not.toHaveBeenCalled();
    expect(b.fake.renderer.setAnimationLoop).not.toHaveBeenCalled(); // no renderer at all
  });

  it('detects the tier, and the URL/storage override beats the option', () => {
    expect(mount().handle.getQuality()).toBe('high');
    expect(mount({}, { signals: { ...DESKTOP, cores: 4 } }).handle.getQuality()).toBe('medium');
    expect(mount({ quality: 'high' }, { override: 'low' }).handle.getQuality()).toBe('low');
  });

  it('the FPS probe steps an auto tier down once when frames are slow', async () => {
    const { fake, handle } = mount();
    const onTier = vi.fn();
    handle.on('tier', onTier);
    await untilReady(fake); // ready → probe starts
    const loop = fake.loop()!;
    for (let t = 0; t < 4000; t += 40) loop(t); // 25 fps for 4 s
    expect(onTier).toHaveBeenCalledTimes(1);
    expect(onTier).toHaveBeenCalledWith({ tier: 'medium', reason: 'probe' });
    expect(fake.renderer.setPixelRatio).toHaveBeenLastCalledWith(expect.any(Number));
  });

  it('no probe when the tier was chosen', async () => {
    const { fake, handle } = mount({ quality: 'high' });
    const onTier = vi.fn();
    handle.on('tier', onTier);
    await untilReady(fake);
    const loop = fake.loop()!;
    for (let t = 0; t < 4000; t += 40) loop(t);
    expect(onTier).not.toHaveBeenCalled();
  });

  it('draws nothing until shaders are compiled', async () => {
    const { fake } = mount();
    expect(fake.loop()).toBeNull();
    await compiled();
    expect(fake.loop()).toBeTypeOf('function');
  });

  it('setQuality off pauses the loop; back on resumes it', async () => {
    const { fake, handle } = mount();
    await compiled();
    handle.setQuality('off');
    expect(fake.loop()).toBeNull();
    handle.setQuality('low');
    expect(fake.loop()).toBeTypeOf('function');
    expect(handle.getQuality()).toBe('low');
  });

  it('setWaypoint to the current destination keeps the flight instead of restarting it', async () => {
    const { handle } = mount();
    const a = handle.setWaypoint('projects');
    const b = handle.setWaypoint('projects');
    expect(b).toBe(a);
    await expect(handle.setWaypoint('hero', { instant: true })).resolves.toBeUndefined();
    await expect(a).resolves.toBeUndefined(); // superseded flights still resolve
  });

  it('highlight lights a registered prop by id (rim shells) and clears; inert after dispose', async () => {
    const { fake, handle } = mount();
    await compiled();
    let ms = 0;
    const frame = () => {
      ms += 50;
      fake.loop()?.(ms);
      const scene = vi.mocked(fake.renderer.render).mock.lastCall![0];
      let shells = 0;
      scene.traverse((o) => {
        if (o.userData.hoverShell) shells++;
      });
      return shells;
    };
    expect(frame()).toBe(0);
    handle.highlight(['pcb-tower', 'not-an-object']);
    expect(frame()).toBeGreaterThan(0);
    handle.highlight(null);
    for (let i = 0; i < 10; i++) frame(); // fades out, then the shells go
    expect(frame()).toBe(0);
    handle.dispose();
    expect(() => handle.highlight('pcb-tower')).not.toThrow();
  });

  it('setTheme: gated by sceneThemeSwitcher, blends over frames, instant under reduced motion', async () => {
    const gated = mount().handle;
    expect(gated.setTheme('desertDune')).toBe(false);
    expect(gated.setTheme('neonMegacity')).toBe(true);
    gated.dispose();

    const { fake, handle } = mount({ flags: { sceneThemeSwitcher: true } });
    await compiled();
    expect(handle.setTheme('desertDune')).toBe(true);
    const r = fake.renderer as unknown as { toneMappingExposure: number };
    expect(r.toneMappingExposure).toBe(1); // blending starts on the next frame
    // dt is clamped to 1/20 s, so step in 50 ms frames.
    let ms = 0;
    for (; ms <= 600; ms += 50) fake.loop()!(ms);
    expect(r.toneMappingExposure).toBeGreaterThan(1);
    expect(r.toneMappingExposure).toBeLessThan(1.15);
    for (; ms <= 1500; ms += 50) fake.loop()!(ms);
    expect(r.toneMappingExposure).toBeCloseTo(1.15);
    handle.dispose();

    const rm = mount({ reducedMotion: true, flags: { sceneThemeSwitcher: true } });
    rm.handle.setTheme('desertDune');
    expect(
      (rm.fake.renderer as unknown as { toneMappingExposure: number }).toneMappingExposure,
    ).toBeCloseTo(1.15);
    rm.handle.dispose();
  });
});
