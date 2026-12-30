/**
 * The 3D city, built and timed out of sight behind its film (ADR-136, a trial). Loaded only when it is wanted: this file
 * brings three.js with it.
 */
import { Vector3 } from 'three/webgpu';
import { holdRange, holdRest } from '../halcyon/camera/holds';
import { Beyond } from '../halcyon/beyond';
import { newTick } from '../halcyon/engine/compile';
import { TIERS } from '../halcyon/engine/quality';
import type { EngineOptions } from '../halcyon/port/live';
import { build, type Built } from '../halcyon/scene';
import { judge, type Verdict } from './speed';

/** Frames drawn before a view is timed, how often it is timed, and frames timed together: the card and the processor overlap. */
const FIRST = 8;
const TIMES = 6;
const TOGETHER = 4;
const UP = new Vector3(0, 1, 0);

/** Milliseconds a frame: slower than this, the other views cannot save it. */
const HOPELESS = 60;

/**
 * What is tried, best first: the tier's own picture, the same with fewer pixels, then with less life and shading, as
 * the governor would leave it. The real `low` city is another build: `?quality=low`.
 */
const LADDER = [
  { name: 'full', share: 1, lighter: false },
  { name: 'fewer pixels', share: 0.71, lighter: false },
  { name: 'fewer pixels, less life', share: 0.71, lighter: true },
] as const;

export interface Tried extends Verdict {
  name: string;
}
export interface HiddenResult {
  gpu: 'WebGPU' | 'WebGL 2';
  tried: Tried[];
  pass: boolean;
}

/** Places on the scroll: every stop, and two moments of every flight. */
function places(): number[] {
  const out: number[] = [];
  for (let i = 0; i < 5; i++) {
    out.push(holdRest(i));
    if (i === 4) break;
    const from = holdRange(i)[1];
    const way = holdRange(i + 1)[0] - from;
    out.push(from + way * 0.35, from + way * 0.7);
  }
  return out;
}

async function time(c: Built, turn: () => Promise<void>): Promise<number[]> {
  const draw = async (n: number): Promise<number> => {
    await turn();
    const from = performance.now();
    for (let i = 0; i < n; i++) {
      newTick(c.world.r);
      c.frame(1 / 60);
    }
    await c.world.settled();
    return (performance.now() - from) / n;
  };
  let ms = 0;
  for (let i = 0; i < FIRST; i++) ms = await draw(1);
  // far too slow: several frames together would hold up a flight that begins meanwhile
  if (ms > HOPELESS) return [ms, await draw(1), await draw(1)];
  const out: number[] = [];
  for (let i = 0; i < TIMES; i++) out.push(await draw(TOGETHER));
  return out;
}

/** All views: along the route, then to the side and back from each stop, as someone flying would look. */
async function views(c: Built, turn: () => Promise<void>): Promise<number[][]> {
  const out: number[][] = [];
  const { cam } = c.world;
  for (const T of places()) {
    c.bench.at = T;
    out.push(await time(c, turn));
    if (judge(out).typical > HOPELESS) break;
  }
  for (let i = 0; i < 5 && judge(out).typical <= HOPELESS; i++) {
    for (const yaw of [Math.PI / 2, Math.PI]) {
      c.bench.place = (t, dt) => {
        c.line.at(holdRest(i), c.pose);
        c.rig.apply(cam, c.pose, t, dt);
        cam.rotateOnWorldAxis(UP, yaw);
        cam.updateMatrixWorld();
      };
      out.push(await time(c, turn));
    }
  }
  c.bench.place = c.bench.at = null;
  return out;
}

/** What only free flight shows. It waits for frames to be drawn, and nobody else draws any here. */
async function rest(c: Built, turn: () => Promise<void>, signal: AbortSignal): Promise<void> {
  let going = true;
  const pump = (async () => {
    while (going) {
      await turn();
      if (!going) return;
      newTick(c.world.r);
      c.frame(1 / 60);
      await c.world.settled();
      await new Promise((f) => setTimeout(f, 16));
    }
  })();
  try {
    await new Beyond(c.world).load(signal);
  } finally {
    going = false;
    await pump;
  }
}

export async function tryCity(
  canvas: HTMLCanvasElement,
  o: EngineOptions & { spacer: HTMLElement },
  turn: () => Promise<void>,
  tell: (what: string) => void,
  signal: AbortSignal,
): Promise<HiddenResult> {
  const mood = (typeof o.mood === 'function' ? o.mood() : o.mood) ?? 'night';
  const { tier, content, spacer } = o;
  let lost: Error | null = null;
  const city = await build(
    canvas,
    {
      ...{ tier, content, mood, spacer, auto: false, behind: turn },
      ...(o.base ? { base: o.base } : {}),
      trial: { frozen: true },
    },
    {
      progress: (p, l) => tell(`${l} ${Math.round(p * 100)}%`),
      error: (e) => (lost = e),
    },
    signal,
  );
  try {
    tell('Loading what only flying shows');
    await rest(city, turn, signal);
    const { world } = city;
    const tried: Tried[] = [];
    for (const step of LADDER) {
      if (step.lighter && tier !== 'low') {
        const p = TIERS.low;
        world.post.lighten();
        world.thin(p.traffic, p.people, p.rain);
      }
      world.setShare(step.share);
      tell(`Timing it: ${step.name}`);
      const v = judge(await views(city, turn));
      signal.throwIfAborted();
      if (lost) throw lost as Error;
      tried.push({ name: step.name, ...v });
      if (v.pass) break;
    }
    return {
      gpu: world.modern ? 'WebGPU' : 'WebGL 2',
      tried,
      pass: tried.at(-1)!.pass,
    };
  } finally {
    city.handle.dispose();
  }
}
