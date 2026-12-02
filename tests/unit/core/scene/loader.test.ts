import { createAssetLoader, PROGRESS_WEIGHTS, weightedProgress } from '@core/scene/loader';
import { Texture, TextureLoader } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeRenderer } from '../../helpers/fakeRenderer';

type Img = Texture<HTMLImageElement>;

afterEach(() => vi.restoreAllMocks());

describe('weightedProgress', () => {
  it('no assets: downloads count as done, compile is the rest', () => {
    expect(weightedProgress([], 0)).toBeCloseTo(PROGRESS_WEIGHTS.assets);
    expect(weightedProgress([], 1)).toBe(1);
  });

  it('weights items by size', () => {
    const v = weightedProgress(
      [
        { fraction: 1, weight: 300 },
        { fraction: 0, weight: 100 },
      ],
      0,
    );
    expect(v).toBeCloseTo(PROGRESS_WEIGHTS.assets * 0.75);
  });

  it('clamps bad inputs', () => {
    expect(weightedProgress([{ fraction: 7, weight: 1 }], 9)).toBe(1);
    expect(weightedProgress([{ fraction: -1, weight: -1 }], -1)).toBeCloseTo(
      PROGRESS_WEIGHTS.assets,
    );
  });
});

describe('createAssetLoader', () => {
  function stubTextures() {
    const resolvers: Array<(t: Img) => void> = [];
    const progress: Array<(e: ProgressEvent) => void> = [];
    vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation((_url, onProgress) => {
      progress.push(onProgress as (e: ProgressEvent) => void);
      return new Promise<Img>((r) => resolvers.push(r));
    });
    return { resolvers, progress };
  }
  const bytes = (loaded: number, total: number) =>
    ({ lengthComputable: true, loaded, total }) as ProgressEvent;

  it('reports byte progress, then compile, monotonically, ending at exactly 1', async () => {
    const { resolvers, progress } = stubTextures();
    const seen: number[] = [];
    const { renderer } = createFakeRenderer();
    const loader = createAssetLoader(renderer, { onProgress: (v) => seen.push(v) });
    const a = loader.texture('/a.png', 300);
    const b = loader.texture('/b.png', 100);
    progress[0]!(bytes(150, 300));
    expect(loader.progress()).toBeCloseTo(PROGRESS_WEIGHTS.assets * (150 / 400), 3);
    resolvers[0]!(new Texture() as Img);
    resolvers[1]!(new Texture() as Img);
    await Promise.all([a, b]);
    await loader.settled();
    expect(loader.progress()).toBeCloseTo(PROGRESS_WEIGHTS.assets);
    await loader.compile({} as never, {} as never);
    expect(renderer.compileAsync).toHaveBeenCalled();
    expect(seen.at(-1)).toBe(1);
    expect([...seen].sort((x, y) => x - y)).toEqual(seen);
  });

  it('a failed asset completes its share and reports the error', async () => {
    vi.spyOn(TextureLoader.prototype, 'loadAsync').mockRejectedValue(new Error('404'));
    const onError = vi.fn();
    const { renderer } = createFakeRenderer();
    const loader = createAssetLoader(renderer, { onError });
    await expect(loader.texture('/missing.png')).rejects.toThrow('404');
    await loader.settled();
    expect(onError).toHaveBeenCalledWith('/missing.png', expect.any(Error));
    expect(loader.progress()).toBeCloseTo(PROGRESS_WEIGHTS.assets);
  });

  it('compile failures still finish the bar', async () => {
    const { renderer } = createFakeRenderer();
    vi.mocked(renderer.compileAsync).mockRejectedValueOnce(new Error('shader'));
    const loader = createAssetLoader(renderer);
    await loader.compile({} as never, {} as never);
    expect(loader.progress()).toBe(1);
  });
});
