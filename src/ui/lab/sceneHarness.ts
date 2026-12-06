/**
 * Lab-only engine harness (`/lab/scene`): mounts the scene on a local canvas so the engine can be
 * exercised in isolation (mount/dispose cycles, stats, events). Not for production pages.
 * three.js arrives through a dynamic import, as in the real adapter.
 */
import { prefersReducedMotion } from '@core/motion/reducedMotion';
import type { SceneHandle, WaypointName } from '@core/scene/types';

type Api = typeof import('@core/scene/api');

export function initSceneHarness(root: HTMLElement): void {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-harness-canvas]');
  const log = root.querySelector<HTMLElement>('[data-harness-log]');
  if (!canvas || !log) return;
  let api: Api | null = null;
  let handle: SceneHandle | null = null;
  let lastHover: string | null = null;

  const write = (line: string) => {
    log.textContent = `${line}\n${log.textContent ?? ''}`.slice(0, 4000);
    // eslint-disable-next-line no-console -- reason: the lab harness mirrors its log for devtools.
    console.info('[scene-harness]', line);
  };
  const load = async () => (api ??= await import('@core/scene/api'));

  const mount = async () => {
    if (handle) return;
    const { createScene } = await load();
    handle = createScene(canvas, { reducedMotion: prefersReducedMotion() });
    handle.on('progress', (e) => write(`progress ${e.value.toFixed(3)}`));
    handle.on('ready', (e) => write(`ready tier=${e.tier}`));
    handle.on('error', (e) => write(`error ${e.code}: ${e.message}`));
    handle.on('objectHover', (e) => {
      const id = e.object?.id ?? null;
      if (id !== lastHover) write(id ? `hover ${id} @${e.x | 0},${e.y | 0}` : 'hover —');
      lastHover = id;
    });
    handle.on('objectClick', (e) => write(`click ${e.id} → ${e.route ?? '—'}`));
    handle.on('tier', (e) => write(`tier ${e.tier} (${e.reason})`));
    handle.on('disposed', (e) => write(`disposed leaked=${e.geometries}g/${e.textures}t`));
  };
  const dispose = () => {
    if (!handle) return null;
    const before = handle.stats();
    handle.dispose();
    handle = null;
    return before;
  };
  /** Resolves on the current handle's `ready` (or after 30 s, so the cycle never hangs; nothing draws before ready). */
  const untilReady = () =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 30_000);
      const off = handle?.on('ready', () => {
        clearTimeout(timer);
        off?.();
        setTimeout(resolve, 100); // a few frames with everything uploaded
      });
    });
  const heap = () => {
    // reason: performance.memory is a non-standard Chromium extension.
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    return mem ? `${(mem.usedJSHeapSize / 1048576).toFixed(1)} MB` : 'n/a';
  };

  const actions: Record<string, () => void | Promise<void>> = {
    mount,
    dispose: () => void dispose(),
    stats: () => {
      if (handle) write(JSON.stringify(handle.stats()));
    },
    cycle: async () => {
      write(`cycle ×10 start heap=${heap()}`);
      for (let i = 0; i < 10; i++) {
        await mount();
        await untilReady();
        const s = dispose();
        write(`#${i + 1} live=${s?.geometries}g/${s?.textures}t/${s?.programs}p calls=${s?.calls}`);
      }
      write(`cycle ×10 end heap=${heap()}`);
      await mount();
    },
  };

  root.querySelector<HTMLInputElement>('[data-harness-scrub]')?.addEventListener('input', (e) => {
    handle?.scrubPath(Number((e.target as HTMLInputElement).value));
  });

  root.addEventListener('click', (e) => {
    const wp = (e.target as HTMLElement).closest<HTMLElement>('[data-harness-waypoint]');
    if (wp && handle) {
      const name = wp.dataset.harnessWaypoint as WaypointName;
      const t0 = performance.now();
      void handle
        .setWaypoint(name)
        .then(() => write(`arrived ${name} in ${Math.round(performance.now() - t0)}ms`));
      return;
    }
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-harness-action]');
    const fn = btn && actions[btn.dataset.harnessAction ?? ''];
    if (fn) void fn();
  });
  void mount();
}
