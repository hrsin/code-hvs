/** Loading what only free flight shows: once, in short pieces, and safely if it is stopped or fails (ADR-132). */
import { Group, Mesh, Object3D } from 'three/webgpu';
import type { WebGPURenderer } from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { Beyond } from '@core/city/halcyon/beyond';
import type { Job } from '@core/city/halcyon/city/later';
import { buildUnseen, unless } from '@core/city/halcyon/engine/unseen';
import type { World } from '@core/city/halcyon/world';

interface Seen {
  drawn: Object3D[];
  compiled: { object: Object3D; background: boolean }[];
}

/** A renderer that asks for a pipeline the first time it meets an object, and draws what is visible. */
function fake(root: Object3D, compile: () => Promise<void> = () => Promise.resolve()) {
  const seen: Seen = { drawn: [], compiled: [] };
  const known = new Set<Object3D>();
  const backend = {
    draw: (o: { object: Object3D }) => void seen.drawn.push(o.object),
    createRenderPipeline: (o: { object: Object3D }, jobs: Promise<void>[] | null) => {
      seen.compiled.push({ object: o.object, background: !!jobs });
      jobs?.push(compile());
    },
  };
  const frame = async (): Promise<void> => {
    await Promise.resolve();
    root.traverseVisible((object) => {
      if (!(object as Mesh).isMesh) return;
      const program = { usedTimes: 0 };
      const pipeline = { usedTimes: 0, vertexProgram: program, fragmentProgram: program };
      const o = { object, pipeline } as never;
      if (!known.has(object)) backend.createRenderPipeline(o, null);
      known.add(object);
      backend.draw(o);
    });
  };
  return { r: { backend } as unknown as WebGPURenderer, backend, seen, frame };
}

function world(
  jobs: Job[],
  sort: () => Generator<void> = function* () {},
  compile?: () => Promise<void>,
) {
  const scene = new Group();
  const [gates, edge, people] = [new Group(), new Group(), new Group()];
  gates.add(new Mesh());
  edge.add(new Mesh(), new Mesh());
  const crowd = Array.from({ length: 6 }, () => new Mesh());
  crowd.forEach((m) => (m.visible = false));
  people.add(...crowd);
  gates.visible = edge.visible = false;
  const street = new Mesh();
  scene.add(gates, edge, people, street);
  const f = fake(scene, compile);
  const walls = { prepare: vi.fn(sort), solids: 3 };
  const w = {
    r: f.r,
    quality: { route: false },
    gates: { group: gates },
    edge: { group: edge },
    block: { later: () => jobs.splice(0), people: { beyond: crowd } },
    walls: vi.fn(() => walls),
    grown: vi.fn(),
    drawn: f.frame,
  };
  return { w: w as unknown as World, spies: w, walls, street, gates, edge, crowd, ...f };
}

const go = new AbortController().signal;

describe('loading what only free flight shows', () => {
  it('builds the city, sorts the walls and builds the shaders, and says how far it is', async () => {
    const did: string[] = [];
    const jobs: Job[] = ['a', 'b'].map((n) => () => void did.push(n));
    const c = world(jobs, function* () {
      did.push('walls');
      yield;
    });
    const beyond = new Beyond(c.w);
    const told: number[] = [];
    await expect(beyond.load(go, (s) => told.push(s))).resolves.toBe(c.walls);
    expect(did).toEqual(['a', 'b', 'walls']);
    expect(told).toEqual([...told].sort((a, b) => a - b));
    expect(told.at(-1)).toBe(1);
    expect(beyond.ready).toBe(true);
    expect(c.seen.compiled.filter((x) => x.background)).toHaveLength(1 + 2 + 6);
  });

  it('shows none of it, and leaves everything hidden as it was', async () => {
    const c = world([]);
    const { draw, createRenderPipeline } = c.backend;
    await new Beyond(c.w).load(go);
    expect(new Set(c.seen.drawn)).toEqual(new Set([c.street]));
    expect([c.gates, c.edge, ...c.crowd].map((o) => o.visible)).not.toContain(true);
    expect(c.edge.children.map((o) => [o.visible, o.frustumCulled])).toEqual([
      [true, true],
      [true, true],
    ]);
    expect(c.backend).toMatchObject({ draw, createRenderPipeline });
  });

  it('loads nothing a second time', async () => {
    const job = vi.fn();
    const c = world([job]);
    const beyond = new Beyond(c.w);
    const first = await beyond.load(go);
    const compiled = c.seen.compiled.length;
    await expect(beyond.load(go)).resolves.toBe(first);
    expect(job).toHaveBeenCalledTimes(1);
    expect(c.spies.walls).toHaveBeenCalledTimes(1);
    expect(c.seen.compiled).toHaveLength(compiled);
  });

  it('stops when the visitor leaves, keeps what is finished, and goes on from there', async () => {
    const stop = new AbortController();
    const did: string[] = [];
    const jobs: Job[] = ['a', 'b', 'c'].map((n) => () => {
      did.push(n);
      if (n === 'b') stop.abort(new Error('left'));
    });
    const c = world(jobs);
    const beyond = new Beyond(c.w);
    await expect(beyond.load(stop.signal)).rejects.toThrow('left');
    expect(did).toEqual(['a', 'b']);
    expect(beyond.ready).toBe(false);
    expect(c.spies.grown).toHaveBeenCalledTimes(1); // what is there can be shown and prepared
    await beyond.load(go);
    expect(did).toEqual(['a', 'b', 'c']);
  });

  it('begins a new load only when the one that was called off has stopped', async () => {
    const stop = new AbortController();
    const did: string[] = [];
    const c = world([
      function* () {
        did.push('begins');
        const from = performance.now();
        while (performance.now() - from < 10); // long enough for the page to be given its turn
        yield;
        did.push('ends');
      },
    ]);
    const beyond = new Beyond(c.w);
    const first = beyond.load(stop.signal).catch(() => did.push('stopped'));
    await Promise.resolve();
    stop.abort(new Error('left'));
    const second = beyond.load(go);
    await first;
    await expect(second).resolves.toBe(c.walls);
    expect(did).toEqual(['begins', 'stopped', 'begins', 'ends']);
  });

  it('can be asked again after a part of the city or a wall failed', async () => {
    let bad = 2;
    const done: string[] = [];
    const c = world(
      [
        function* () {
          yield;
          if (bad === 2) throw new Error(`no memory ${bad--}`);
          done.push('built');
        },
      ],
      function* () {
        yield;
        if (bad === 1) throw new Error(`no memory ${bad--}`);
        done.push('sorted');
      },
    );
    const beyond = new Beyond(c.w);
    await expect(beyond.load(go)).rejects.toThrow('no memory 2');
    await expect(beyond.load(go)).rejects.toThrow('no memory 1');
    await beyond.load(go);
    expect(done).toEqual(['built', 'sorted']);
    expect(beyond.ready).toBe(true);
  });

  it('waits for the shaders, but not once the visitor has left', async () => {
    const c = world([], undefined, () => new Promise(() => {}));
    const stop = new AbortController();
    const { draw } = c.backend;
    const load = new Beyond(c.w).load(stop.signal);
    setTimeout(() => stop.abort(new Error('left')), 30);
    await expect(load).rejects.toThrow('left');
    expect(c.backend.draw).toBe(draw);
    expect(c.gates.visible).toBe(false);
  });
});

describe('drawing unseen', () => {
  it('opens a hidden group for one of its parts only', async () => {
    const root = new Group();
    const shut = new Group();
    const [a, b] = [new Mesh(), new Mesh()];
    shut.visible = false;
    root.add(shut.add(a, b));
    const f = fake(root);
    await buildUnseen(f.r, [[a]], f.frame, go);
    expect(f.seen.compiled.map((x) => x.object)).toEqual([a]);
    expect(f.seen.drawn).toEqual([]);
    expect([shut.visible, a.visible, b.visible]).toEqual([false, true, true]);
  });

  it('gives up waiting as soon as it is told to', async () => {
    const stop = new AbortController();
    const wait = unless(stop.signal, new Promise(() => {}));
    stop.abort(new Error('left'));
    await expect(wait).rejects.toThrow('left');
    await expect(unless(go, Promise.resolve(3))).resolves.toBe(3);
  });
});
