/** Recording groups without showing them, against a stand-in for the renderer (ADR-132). */
import { Box3, BundleGroup, Group, Mesh, PerspectiveCamera, Vector3 } from 'three/webgpu';
import type { WebGPURenderer } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { refreshBundlesLightly } from '@core/city/halcyon/engine/bundles';
import { Preparer, type Recorded, type Way } from '@core/city/halcyon/engine/prepare';

const PLAIN = {};

/** Records and replays as three.js does: one recording for each group and camera. */
class Fake {
  readonly drawn: BundleGroup[] = [];
  readonly recorded: BundleGroup[] = [];
  private data = new Map<object, { version?: number; renderObjects?: object[] }>();
  private keys = new Map<object, Map<object, object>>();
  _currentRenderContext = {};
  _bundles = {
    get: (g: object, c: object): object => {
      const of = this.keys.get(g) ?? new Map<object, object>();
      this.keys.set(g, of);
      if (!of.has(c)) of.set(c, {});
      return of.get(c)!;
    },
  };
  backend = {
    isWebGPUBackend: true,
    get: (o: object) => {
      if (!this.data.has(o)) this.data.set(o, {});
      return this.data.get(o)!;
    },
    addBundle: (_: unknown, b: { bundleGroup: BundleGroup }) => void this.drawn.push(b.bundleGroup),
  };
  _bundleNeedsUpdate(g: BundleGroup & { version: number }, d: { version?: number }): boolean {
    return d.version !== g.version;
  }
  _renderBundle(b: { bundleGroup: BundleGroup & { version: number }; camera: object }): void {
    const d = this.backend.get(this._bundles.get(b.bundleGroup, b.camera));
    if (this._bundleNeedsUpdate(b.bundleGroup, d)) {
      this.recorded.push(b.bundleGroup);
      d.version = b.bundleGroup.version;
      d.renderObjects = b.bundleGroup.children.map((c) => ({
        material: (c as Mesh).material,
        getNodeBuilderState: () => (c.userData.shader as object | undefined) ?? PLAIN,
      }));
    }
    this.backend.addBundle({}, b);
  }
  /** One frame: every pass draws what is visible. The last camera has its turn in every fourth frame only. */
  frame(n: number, cams: readonly object[], hosts: readonly Group[]): void {
    this.drawn.length = this.recorded.length = 0;
    cams.forEach((camera, i) => {
      if (i === cams.length - 1 && n % 4) return;
      for (const h of hosts) {
        if (!h.visible) continue;
        for (const g of h.children) {
          const bundleGroup = g as BundleGroup & { version: number };
          const opaque = bundleGroup.children;
          this._renderBundle({
            bundleGroup,
            camera,
            renderList: { opaque, transparent: [] },
          } as never);
        }
      }
    });
  }
}

const block = (x: number, meshes = 4, groups = 1): Recorded => {
  const host = new Group();
  host.visible = false;
  for (let i = 0; i < groups; i++) {
    const g = new BundleGroup();
    for (let k = 0; k < meshes; k++) g.add(new Mesh());
    host.add(g);
  }
  const box = new Box3(new Vector3(x - 5, -5, -5), new Vector3(x + 5, 5, 5));
  return { host, groups: host.children as BundleGroup[], box, reach: 60, round: 0 };
};

/** The camera goes along x at 10 m a second and looks where it goes. */
const way: Way = {
  from: 0,
  to: 60,
  landings: [0],
  at(s, cam) {
    cam.position.set(s * 10, 0, 0);
    cam.lookAt(s * 10 + 1, 0, 0);
  },
};

function city(parts: Recorded[]) {
  const fake = new Fake();
  const r = fake as unknown as WebGPURenderer;
  refreshBundlesLightly(r);
  const cams = [{}, {}, {}];
  const p = new Preparer(r, way, new PerspectiveCamera(50, 1.6, 0.1, 1000));
  p.watch(parts);
  p.course = { at: 0, dir: 1, cut: -1, resting: true };
  const hosts = parts.map((x) => x.host as Group);
  let n = 0;
  const run = (frames: number, each: () => void = () => {}): void => {
    for (let i = 0; i < frames; i++) {
      p.before();
      fake.frame(n++, cams, hosts);
      p.after();
      each();
    }
  };
  return { fake, p, run, hosts };
}

describe('preparing the city ahead', () => {
  it('records a block for every pass, shadows drawn by turns included, and shows none of it', () => {
    const b = block(200);
    const { fake, p, run } = city([b]);
    let recorded = 0;
    let shown = 0;
    run(60, () => {
      recorded += fake.recorded.length;
      shown += fake.drawn.length;
      expect(b.host.visible).toBe(false);
    });
    expect({ recorded, shown, ...p.progress }).toEqual({ recorded: 3, shown: 0, ready: 1, all: 1 });
    b.host.visible = true;
    run(8, () => expect(fake.recorded).toHaveLength(0));
  });

  it('spreads the work over many frames', () => {
    const parts = Array.from({ length: 20 }, (_, i) => block(100 + i * 20, 10, 2));
    const { fake, p, run } = city(parts);
    let most = 0;
    run(600, () => {
      most = Math.max(most, fake.recorded.length * 10);
    });
    expect(p.progress).toEqual({ ready: 20, all: 20 });
    expect(most).toBeLessThanOrEqual(24 + 10);
  });

  it('leaves alone what the way never shows', () => {
    const off = block(-400);
    const { p, run, fake } = city([off, block(200)]);
    let recorded = 0;
    run(60, () => {
      recorded += fake.recorded.filter((g) => off.groups.includes(g)).length;
    });
    expect(recorded).toBe(0);
    expect(p.progress.all).toBe(1);
  });

  it('prepares what is near a camera that has left the way', () => {
    const [near, far] = [block(-100), block(-4000)];
    const { p, run, fake } = city([near, far]);
    p.loose = true;
    const seen = new Set<BundleGroup>();
    run(60, () => fake.recorded.forEach((g) => seen.add(g)));
    expect([...seen]).toEqual(near.groups);
  });

  it('keeps what it recorded when more parts come', () => {
    const a = block(200);
    const { fake, p, run, hosts } = city([a]);
    run(60);
    const b = block(300);
    hosts.push(b.host as Group);
    p.watch([b, { ...a }]);
    let again = 0;
    run(60, () => {
      again += fake.recorded.filter((g) => a.groups.includes(g)).length;
    });
    expect(again).toBe(0);
    expect(p.progress).toEqual({ ready: 2, all: 2 });
  });

  it('replaces every recording after a change, a few to a frame, and says when it is done', () => {
    const parts = Array.from({ length: 12 }, (_, i) => block(100 + i * 30, 10));
    const { fake, p, run } = city(parts);
    run(400);
    const alone = new BundleGroup();
    const v = (alone as unknown as { version: number }).version;
    p.renew([...parts.flatMap((x) => x.groups), alone]);
    expect(p.renewing).toBe(true);
    let most = 0;
    let recorded = 0;
    run(600, () => {
      most = Math.max(most, fake.recorded.length * 10);
      recorded += fake.recorded.length;
    });
    expect(p.renewing).toBe(false);
    expect((alone as unknown as { version: number }).version).toBeGreaterThan(v);
    expect(recorded).toBe(12 * 3);
    expect(most).toBeLessThanOrEqual(24 + 10);
    expect(p.progress.ready).toBe(12);
  });
});

describe('refreshing a recording lightly', () => {
  it('keeps one object of each material and shader, also after it was recorded again', () => {
    const fake = new Fake();
    refreshBundlesLightly(fake as unknown as WebGPURenderer);
    const b = block(0, 9);
    b.host.visible = true;
    const cam = {};
    const mats = [{ uuid: 'a' }, { uuid: 'b' }];
    b.groups[0]!.children.forEach((c, i) => ((c as Mesh).material = mats[i % 2] as never));
    const held = (): number =>
      fake.backend.get(fake._bundles.get(b.groups[0]!, cam)).renderObjects!.length;
    const run = (n: number): void => {
      for (let i = 0; i < n; i++) fake.frame(0, [cam], [b.host as Group]);
    };
    run(3);
    expect(held()).toBe(9);
    run(8);
    expect(held()).toBe(2);
    // of the first material, one mesh carries more than the rest and so has a shader of its own
    b.groups[0]!.children[4]!.userData.shader = {};
    b.groups[0]!.needsUpdate = true;
    run(3);
    expect(held()).toBe(9);
    run(8);
    expect(held()).toBe(3);
  });
});
