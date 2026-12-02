import { createEngine, MAX_DELTA } from '@core/scene/engine';
import {
  BoxGeometry,
  CanvasTexture,
  DataTexture,
  Mesh,
  MeshStandardMaterial,
  ShaderMaterial,
  WebGLRenderTarget,
} from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeRenderer } from '../../helpers/fakeRenderer';

function setup() {
  const fake = createFakeRenderer();
  const canvas = document.createElement('canvas');
  document.body.append(canvas);
  const add = vi.spyOn(canvas, 'addEventListener');
  const remove = vi.spyOn(canvas, 'removeEventListener');
  const docAdd = vi.spyOn(document, 'addEventListener');
  const docRemove = vi.spyOn(document, 'removeEventListener');
  const lost = vi.fn();
  const restored = vi.fn();
  const engine = createEngine(canvas, {
    antialias: true,
    maxDpr: 1.5,
    createRenderer: () => fake.renderer,
    onContextLost: lost,
    onContextRestored: restored,
  });
  return { fake, canvas, engine, add, remove, docAdd, docRemove, lost, restored };
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('engine', () => {
  it('configures sRGB output and ACES tone mapping, and starts one loop', () => {
    const { fake } = setup();
    expect(fake.renderer.outputColorSpace).toBe('srgb');
    expect(fake.renderer.toneMapping).toBe(4); // ACESFilmicToneMapping
    expect(fake.loop()).toBeTypeOf('function');
  });

  it('caps DPR per tier', () => {
    vi.stubGlobal('devicePixelRatio', 3);
    const { fake, engine } = setup();
    expect(fake.renderer.setPixelRatio).toHaveBeenLastCalledWith(1.5);
    engine.setMaxDpr(1);
    expect(fake.renderer.setPixelRatio).toHaveBeenLastCalledWith(1);
    vi.unstubAllGlobals();
  });

  it('feeds a clamped delta (0 on the first frame and after a stall)', () => {
    const { fake, engine } = setup();
    const dts: number[] = [];
    engine.onFrame((dt) => dts.push(dt));
    const loop = fake.loop()!;
    loop(1000);
    loop(1016);
    loop(5000); // a 4 s stall
    expect(dts[0]).toBe(0);
    expect(dts[1]).toBeCloseTo(0.016);
    expect(dts[2]).toBe(MAX_DELTA);
  });

  it('pauses while hidden and while any reason holds', () => {
    const { fake, engine } = setup();
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(fake.loop()).toBeNull();
    engine.pause('manual');
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(engine.isRunning()).toBe(false); // still held by 'manual'
    engine.resume('manual');
    expect(engine.isRunning()).toBe(true);
  });

  it('pauses on context loss and resumes on restore', () => {
    const { canvas, engine, lost, restored } = setup();
    const e = new Event('webglcontextlost', { cancelable: true });
    canvas.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(engine.isRunning()).toBe(false);
    expect(lost).toHaveBeenCalled();
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(engine.isRunning()).toBe(true);
    expect(restored).toHaveBeenCalled();
  });

  it('dispose releases geometries, materials, textures, render targets and listeners', () => {
    const { fake, engine, add, remove, docAdd, docRemove } = setup();
    const mapped = new MeshStandardMaterial({
      map: new CanvasTexture(document.createElement('canvas')),
      emissiveMap: new DataTexture(new Uint8Array(4), 1, 1),
    });
    const shader = new ShaderMaterial({
      uniforms: { tex: { value: new DataTexture(new Uint8Array(4), 1, 1) } },
    });
    const parent = new Mesh(new BoxGeometry(), mapped);
    parent.add(new Mesh(new BoxGeometry(), [mapped, shader]));
    engine.scene.add(parent);
    const shaderTex = shader.uniforms.tex!.value as DataTexture;
    const shaderDispose = vi.fn();
    shaderTex.addEventListener('dispose', shaderDispose);
    const rt = engine.track(new WebGLRenderTarget(4, 4));
    const rtDispose = vi.spyOn(rt, 'dispose');
    const matDispose = vi.spyOn(mapped, 'dispose');
    engine.onFrame(() => {});

    fake.loop()!(0); // render once: everything is "uploaded"
    expect(fake.live.geometries.size).toBe(2);
    expect(fake.live.textures.size).toBe(2);

    const report = engine.dispose();
    expect(report).toEqual({ geometries: 0, textures: 0 });
    expect(matDispose).toHaveBeenCalled();
    expect(shaderDispose).toHaveBeenCalled();
    expect(rtDispose).toHaveBeenCalled();
    expect(fake.renderer.dispose).toHaveBeenCalled();
    expect(fake.loop()).toBeNull();
    expect(engine.scene.children).toHaveLength(0);
    expect(remove.mock.calls.length).toBe(add.mock.calls.length);
    const docVis = (calls: unknown[][]) => calls.filter((c) => c[0] === 'visibilitychange').length;
    expect(docVis(docRemove.mock.calls)).toBe(docVis(docAdd.mock.calls));
    expect(engine.dispose()).toEqual({ geometries: 0, textures: 0 }); // idempotent
  });

  it('mount → dispose ten times leaves nothing live', () => {
    for (let i = 0; i < 10; i++) {
      const { fake, engine } = setup();
      engine.scene.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()));
      fake.loop()!(0);
      expect(engine.dispose().geometries).toBe(0);
      expect(fake.live.geometries.size).toBe(0);
    }
  });
});

describe('mountScene', () => {
  it('emits progress then ready, and disposes cleanly', async () => {
    const { mountScene } = await import('@core/scene/runtime');
    const fake = createFakeRenderer();
    const handle = mountScene(
      document.createElement('canvas'),
      {},
      {
        createRenderer: () => fake.renderer,
      },
    );
    const order: string[] = [];
    handle.on('progress', () => order.push('progress'));
    handle.on('ready', () => order.push('ready'));
    await Promise.resolve();
    expect(order).toEqual(['progress', 'ready']);
    fake.loop()!(0);
    expect(handle.stats().geometries).toBeGreaterThan(0);
    handle.dispose();
    expect(fake.live.geometries.size).toBe(0);
  });

  it('reports webgl-unsupported and returns an inert handle when the renderer throws', async () => {
    const { mountScene } = await import('@core/scene/runtime');
    const handle = mountScene(
      document.createElement('canvas'),
      {},
      {
        createRenderer: () => {
          throw new Error('no webgl2');
        },
      },
    );
    const onError = vi.fn();
    handle.on('error', onError);
    await Promise.resolve();
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: 'webgl-unsupported' }));
    expect(handle.getQuality()).toBe('off');
  });
});
