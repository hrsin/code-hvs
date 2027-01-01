/**
 * Gets the 3D city ready behind its film as far as that costs the visitor nothing (ADR-147): its files go into the
 * browser's cache, and a worker plans and shapes the skyline. Nothing here may use the graphics card or keep the page
 * busy: the film would stutter (ADR-136). So three.js is fetched, but runs only once somebody asks to fly.
 */
import { hasFinePointer } from '@core/utils/media';
import { media, NARROW } from '../media';
import { type Planned, sameOrder, skylineAhead } from '../halcyon/city/skyline-ahead';
import { FACES, HERALD_FILE, scanKind, scansFile, SCREENS_FILE } from '../halcyon/engine/files';
import { type Tier, TIERS } from '../halcyon/engine/quality';
import type { Answer, Errand } from './ahead.worker';

/** ms between two looks at whether the moment is good. */
const LOOK = 250;

export interface Ahead {
  /** The skyline, for whoever builds the city. It is given away once. */
  skyline: Planned;
  /** Begins nothing more. What is being fetched is finished: the city asks for the same file in a moment. */
  stop(): void;
  dispose(): void;
}

interface Connection {
  saveData?: boolean;
  effectiveType?: string;
}
/** Worth preparing for? Not for a finger, which is offered no flying, nor where data is dear or slow to come. */
export function mayPrepare(): boolean {
  const { saveData, effectiveType = '' } =
    (navigator as Navigator & { connection?: Connection }).connection ?? {};
  return hasFinePointer() && !saveData && !/2g|3g/.test(effectiveType);
}

/** Asks as three.js will, without taking the card into use. Where there is no WebGPU: every computer's card reads BC7. */
async function kindOfScans(): Promise<'bc7' | 'astc' | null> {
  // its types do not know `featureLevel` yet
  const like: object = { powerPreference: 'high-performance', featureLevel: 'compatibility' };
  const adapter = await navigator.gpu?.requestAdapter(like).catch(() => null);
  return adapter ? scanKind((f) => adapter.features.has(f)) : 'bc7';
}

/** Is the film still fetching pictures? A player that knows says so itself (`fetching`); otherwise the browser does. */
export const fetching = (film: object): boolean =>
  'fetching' in film
    ? !!film.fetching
    : [...document.querySelectorAll('video')].some((v) => v.networkState === v.NETWORK_LOADING);

/** Once the page has nothing to do. */
const idle = (): Promise<unknown> =>
  new Promise((f) =>
    typeof requestIdleCallback === 'function' ? requestIdleCallback(f) : setTimeout(f, 50),
  );

/**
 * `code`: the address of the city's own module, if it is known. `free`: may something be begun now? Asked before every
 * piece of work.
 */
export function prepare(o: {
  tier: Exclude<Tier, 'off'>;
  base: string;
  code: string | null;
  free(): boolean;
}): Ahead {
  const { near, route: along, plain, scans, sharp } = TIERS[o.tier];
  let over = false;
  let worker: Worker | null = null;
  let plan: Planned | null = null;

  const send = (e: Errand): Promise<Answer> =>
    new Promise((ok, no) => {
      worker ??= new Worker(new URL('./ahead.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (m: MessageEvent<Answer>) => ok(m.data);
      worker.onerror = () => {
        over = true; // it would not answer the next time either
        no(new Error('The worker that prepares the city failed'));
      };
      worker.postMessage(e);
    });
  const get = (name: string) => send({ get: new URL(o.base + name, location.href).href });

  /** Resolves when the next piece may begin: false if there will be none. It has to be quiet twice in a row. */
  const turn = async (): Promise<boolean> => {
    const good = (): boolean => !document.hidden && !media(NARROW).matches && o.free();
    for (let quiet = 0; quiet < 2 || !good();) {
      await new Promise((f) => setTimeout(f, LOOK));
      if (over || !mayPrepare()) return false;
      quiet = good() ? quiet + 1 : 0;
      if (quiet === 2) await idle();
    }
    return !over;
  };

  const shape = async (): Promise<void> => {
    const { route } = await send({ route: new URL(o.base, location.href).href });
    if (!route || over) return;
    const order = { route, q: { near, route: along, plain } };
    const made = skylineAhead(order);
    plan = (asked) => (sameOrder(order, asked) ? made : null);
  };
  let kind: 'bc7' | 'astc' | null = null;
  const surfaces = async (size: number) => {
    kind ??= await kindOfScans();
    if (kind) await get(`tex/${scansFile(size, kind)}`);
  };
  /** In the order in which the city asks for them; the large sharp scans come last, as they do there. */
  const work: (() => Promise<unknown>)[] = [
    async () => o.code && send({ code: o.code }),
    () => surfaces(scans),
    () => get(HERALD_FILE),
    () => get(SCREENS_FILE),
    () => Promise.all(FACES.map((f) => document.fonts.load(f))),
    shape,
    ...(sharp ? [() => surfaces(sharp)] : []),
  ];
  const drop = (): void => {
    worker?.terminate();
    worker = null;
  };
  void (async () => {
    for (const piece of work) {
      if (!(await turn())) break;
      // what does not come now comes with the city, which also says so if it cannot
      await piece().catch((e: unknown) => console.warn('Not prepared for flying:', e));
    }
    drop();
  })();

  return {
    skyline: (order) => {
      const made = plan?.(order) ?? null;
      plan = null;
      return made;
    },
    stop: () => void (over = true),
    dispose: () => {
      over = true;
      plan = null;
      drop();
    },
  };
}
