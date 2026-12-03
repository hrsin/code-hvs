import { createEngine } from '@core/scene/engine';
import { BLOOM_LAYER, createPostFx, markBloom } from '@core/scene/postfx';
import { TIER_CONFIG } from '@core/scene/quality';
import { neonMegacity as testTheme } from '@core/scene/themes';
import { Group, Mesh, BoxGeometry, MeshBasicMaterial } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createFakeRenderer } from '../../helpers/fakeRenderer';

function setup() {
  const fake = createFakeRenderer();
  const engine = createEngine(document.createElement('canvas'), {
    antialias: false,
    maxDpr: 1,
    createRenderer: () => fake.renderer,
  });
  const setRenderer = vi.spyOn(engine, 'setRenderer');
  return { engine, setRenderer, fx: createPostFx(engine) };
}

describe('postfx', () => {
  it('is toggled by tier: composer on high/medium, direct render on low', () => {
    const { fx, setRenderer } = setup();
    fx.apply(TIER_CONFIG.high, testTheme);
    expect(fx.enabled()).toBe(true);
    expect(setRenderer).toHaveBeenLastCalledWith(expect.any(Function));
    fx.apply(TIER_CONFIG.low, testTheme);
    expect(fx.enabled()).toBe(false);
    expect(setRenderer).toHaveBeenLastCalledWith(null);
  });

  it('prepare compiles target variants, the bloom stand-in and pass materials, then restores', async () => {
    const { engine, fx } = setup();
    const glow = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    const plain = new MeshBasicMaterial();
    markBloom(glow);
    engine.scene.add(glow, new Mesh(new BoxGeometry(), plain));
    const r = engine.renderer;
    const seen: string[] = [];
    vi.mocked(r.compileAsync).mockImplementation(async (scene) => {
      const mats = new Set<string>();
      scene.traverse((o) => {
        const m = (o as Mesh).material as MeshBasicMaterial | undefined;
        if (m) mats.add(m === plain ? 'plain' : m.type);
      });
      seen.push([...mats].join(','));
      return scene;
    });
    await fx.prepare();
    // One call per scene part (glow, plain), twice (as-is, then darkened), then the passes.
    expect(seen.slice(0, 2)).toEqual(['MeshBasicMaterial', 'plain']);
    expect(seen.slice(2, 4)).toEqual(['MeshBasicMaterial', 'MeshBasicMaterial']); // stand-in
    expect(seen[4]).toContain('ShaderMaterial'); // pass materials
    expect((engine.scene.children[1] as Mesh).material).toBe(plain); // restored
    expect(r.setRenderTarget).toHaveBeenLastCalledWith(null);
  });

  it('dispose hands rendering back to the engine', () => {
    const { fx, setRenderer } = setup();
    fx.apply(TIER_CONFIG.high, testTheme);
    fx.dispose();
    expect(setRenderer).toHaveBeenLastCalledWith(null);
  });

  it('markBloom puts a whole subtree on the bloom layer', () => {
    const g = new Group();
    const m = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    g.add(m);
    markBloom(g);
    expect(m.layers.isEnabled(BLOOM_LAYER)).toBe(true);
    expect(m.layers.isEnabled(0)).toBe(true); // still rendered normally
  });
});
