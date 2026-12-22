import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { swapImage } from '@core/city/engine/textures';
import { compileFor, takeOut } from '@core/city/engine/warmup';
import { createSky } from '@core/city/engine/world/sky';

// What keeps the first visit short: few shader programs, made all at once, and none of them slow to build.

const lights = (scene: THREE.Scene) => {
  const on: THREE.Light[] = [];
  scene.traverseVisible((o) => {
    if ((o as THREE.Light).isLight && o.layers.test(new THREE.Camera().layers))
      on.push(o as THREE.Light);
  });
  return on;
};

describe('takeOut', () => {
  it('hides the meshes but keeps the count of lights, dark', () => {
    const scene = new THREE.Scene();
    const car = new THREE.Group();
    const body = new THREE.Mesh();
    const lamp = new THREE.SpotLight('#fff', 150);
    body.add(lamp);
    car.add(body);
    scene.add(car);

    const putBack = takeOut([car]);
    expect(body.layers.test(new THREE.Camera().layers)).toBe(false);
    expect(lights(scene)).toEqual([lamp]);
    expect(lamp.intensity).toBe(0);

    putBack();
    expect(body.layers.mask).toBe(1);
    expect(lamp.intensity).toBe(150);
  });
});

describe('compileFor', () => {
  const fake = (readyAfter: number) => {
    let polls = 0;
    let target: THREE.WebGLRenderTarget | null = null;
    const compiledWith: (THREE.WebGLRenderTarget | null)[] = [];
    const renderer = {
      getRenderTarget: () => target,
      setRenderTarget: (t: THREE.WebGLRenderTarget | null) => void (target = t),
      compile: () => void compiledWith.push(target),
      info: { programs: [{ isReady: () => ++polls > readyAfter }] },
    };
    return { renderer: renderer as unknown as THREE.WebGLRenderer, compiledWith };
  };

  it('compiles for the given target, waits until ready, and leaves the target as it was', async () => {
    const { renderer, compiledWith } = fake(2);
    const rt = new THREE.WebGLRenderTarget(1, 1);
    await compileFor(renderer, new THREE.Scene(), new THREE.Camera(), rt);
    expect(compiledWith).toEqual([rt]);
    expect(renderer.getRenderTarget()).toBeNull();
    expect(renderer.info.programs![0]).toBeDefined();
  });

  it('leaves out what is skipped, but not its lights, and gives the materials back', async () => {
    const scene = new THREE.Scene();
    const late = new THREE.Group();
    const material = new THREE.MeshBasicMaterial();
    const body = new THREE.Mesh(new THREE.BufferGeometry(), material);
    late.add(body, new THREE.SpotLight());
    scene.add(late);
    const { renderer } = fake(0);
    let during: unknown = 'not compiled';
    let lit = 0;
    renderer.compile = ((s: THREE.Scene) => {
      during = body.material;
      lit = lights(s).length;
    }) as unknown as THREE.WebGLRenderer['compile'];
    await compileFor(renderer, scene, new THREE.Camera(), null, undefined, [late]);
    expect(during).toBeUndefined();
    expect(lit).toBe(1);
    expect(body.material).toBe(material);
  });

  it('stops waiting when the build is aborted', async () => {
    const { renderer } = fake(Infinity);
    const ctrl = new AbortController();
    const done = compileFor(renderer, new THREE.Scene(), new THREE.Camera(), null, ctrl.signal);
    ctrl.abort();
    await expect(done).resolves.toBeUndefined();
  });
});

describe('swapImage', () => {
  it('frees every copy of a texture before the first new upload: they share it on the card', () => {
    const image = {} as HTMLImageElement;
    const first = new THREE.Texture({} as HTMLImageElement);
    const copy = first.clone();
    const log: string[] = [];
    first.addEventListener('dispose', () => log.push('free'));
    copy.addEventListener('dispose', () => log.push('free'));
    const initTexture = (t: THREE.Texture) => {
      expect(t.source.data).toBe(image);
      log.push('upload');
    };
    swapImage({ initTexture }, [first, copy], image);
    expect(log).toEqual(['free', 'free', 'upload', 'upload']);
  });
});

describe('the moons', () => {
  it('fix their look when compiled: with all six in one program it took 6 s to build', () => {
    const styles: unknown[] = [];
    createSky().object.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
      if (m?.name !== 'moon') return;
      styles.push(m.defines.MOON_STYLE);
      expect(m.uniforms.uStyle).toBeUndefined();
      expect(m.fragmentShader).not.toMatch(/uniform float uStyle/);
    });
    expect(styles).toEqual(['4.0', '0.0']);
  });
});
