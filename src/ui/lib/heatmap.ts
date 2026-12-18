/**
 * Browser side of the lab heat map (ADR-075): frames the chosen page at a phone or desktop
 * width, scales it to fit, and lays the click cells over it. The frame is same-origin, so its
 * full height can be read once it loads. The page and device are radio pills (lab redesign task 8).
 */
import { heatmapCells } from '@core/analytics/dashboard';
import type { Summary } from '@core/analytics/summary';

const WIDTH = { phone: 390, desktop: 1280 } as const;
const MAX_HEIGHT = 8000;

/** Wires one heat map; returns its cleanup (observer and listeners), run before a page swap. */
export function setUpHeatmap(root: HTMLElement): () => void {
  const firstPage = root.querySelector<HTMLInputElement>('input[name="heat-page"]');
  const frame = root.querySelector<HTMLIFrameElement>('[data-heat-frame]');
  const stage = root.querySelector<HTMLElement>('[data-heat-stage]');
  const viewport = root.querySelector<HTMLElement>('[data-heat-viewport]');
  const cells = root.querySelector<HTMLElement>('[data-heat-cells]');
  const data = root.querySelector('[data-heat-data]')?.textContent;
  if (!firstPage || !frame || !stage || !viewport || !cells || !data) return () => undefined;
  const stop = new AbortController();
  const { signal } = stop;
  const clicks = JSON.parse(data) as Summary['clicks'];
  const cols = Number(root.dataset.cols);
  const rows = Number(root.dataset.rows);
  cells.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  cells.style.gridTemplateRows = `repeat(${rows}, 1fr)`;

  const page = () =>
    root.querySelector<HTMLInputElement>('input[name="heat-page"]:checked')?.value ??
    firstPage.value;
  const device = () =>
    root.querySelector<HTMLInputElement>('input[name="heat-device"]:checked')?.value === 'phone'
      ? 'phone'
      : 'desktop';

  const fit = () => {
    const width = WIDTH[device()];
    const height = frame.offsetHeight;
    const scale = Math.min(1, viewport.clientWidth / width);
    stage.style.transform = `scale(${scale})`;
    viewport.style.blockSize = `${Math.ceil(height * scale)}px`;
  };

  const drawCells = () => {
    const list = heatmapCells({ clicks } as Summary, page(), device());
    const peak = Math.max(1, ...list.map((c) => c.n));
    cells.replaceChildren(
      ...list.map(({ c, r, n }) => {
        const dot = document.createElement('span');
        dot.style.gridColumn = String(c + 1);
        dot.style.gridRow = String(r + 1);
        dot.style.opacity = String(0.15 + 0.75 * (n / peak));
        return dot;
      }),
    );
  };

  const load = () => {
    const width = WIDTH[device()];
    frame.style.inlineSize = `${width}px`;
    frame.style.blockSize = `${Math.round(width * 1.6)}px`;
    frame.src = `${page()}?heatmap=1`;
    drawCells();
    fit();
  };

  frame.addEventListener(
    'load',
    () => {
      try {
        const doc = frame.contentDocument?.documentElement;
        if (doc) frame.style.blockSize = `${Math.min(MAX_HEIGHT, doc.scrollHeight)}px`;
      } catch {
        // Not readable: keep the default height.
      }
      fit();
    },
    { signal },
  );
  root.addEventListener(
    'change',
    (e) => {
      if ((e.target as HTMLElement).matches('input[name="heat-page"], input[name="heat-device"]'))
        load();
    },
    { signal },
  );
  const resize = new ResizeObserver(fit);
  resize.observe(viewport);
  load();
  return () => {
    stop.abort();
    resize.disconnect();
  };
}

let cleanups: (() => void)[] = [];
let booted = false;

export function bootHeatmap(): void {
  const run = () => {
    cleanups = [...document.querySelectorAll<HTMLElement>('[data-heatmap]')].map(setUpHeatmap);
  };
  const stopAll = () => {
    cleanups.forEach((c) => c());
    cleanups = [];
  };
  if (!booted) {
    booted = true;
    document.addEventListener('astro:before-swap', stopAll);
    document.addEventListener('astro:after-swap', run);
  }
  stopAll();
  run();
}
