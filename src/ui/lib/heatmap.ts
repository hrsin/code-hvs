/**
 * Browser side of the lab heat map (ADR-075): frames the chosen page at a phone or desktop
 * width, scales it to fit, and lays the click cells over it. The frame is same-origin, so its
 * full height can be read once it loads.
 */
import { heatmapCells } from '@core/analytics/dashboard';
import type { Summary } from '@core/analytics/summary';

const WIDTH = { phone: 390, desktop: 1280 } as const;
const MAX_HEIGHT = 8000;

function setUp(root: HTMLElement): void {
  const select = root.querySelector<HTMLSelectElement>('[data-heat-page]');
  const frame = root.querySelector<HTMLIFrameElement>('[data-heat-frame]');
  const stage = root.querySelector<HTMLElement>('[data-heat-stage]');
  const viewport = root.querySelector<HTMLElement>('[data-heat-viewport]');
  const cells = root.querySelector<HTMLElement>('[data-heat-cells]');
  const data = root.querySelector('[data-heat-data]')?.textContent;
  if (!select || !frame || !stage || !viewport || !cells || !data) return;
  const clicks = JSON.parse(data) as Summary['clicks'];
  const cols = Number(root.dataset.cols);
  const rows = Number(root.dataset.rows);
  cells.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  cells.style.gridTemplateRows = `repeat(${rows}, 1fr)`;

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
    const list = heatmapCells({ clicks } as Summary, select.value, device());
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
    frame.src = `${select.value}?heatmap=1`;
    drawCells();
    fit();
  };

  frame.addEventListener('load', () => {
    try {
      const doc = frame.contentDocument?.documentElement;
      if (doc) frame.style.blockSize = `${Math.min(MAX_HEIGHT, doc.scrollHeight)}px`;
    } catch {
      // Not readable: keep the default height.
    }
    fit();
  });
  select.addEventListener('change', load);
  root.addEventListener('change', (e) => {
    if ((e.target as HTMLElement).matches('input[name="heat-device"]')) load();
  });
  new ResizeObserver(fit).observe(viewport);
  load();
}

export function bootHeatmap(): void {
  const run = () => document.querySelectorAll<HTMLElement>('[data-heatmap]').forEach(setUp);
  run();
  document.addEventListener('astro:after-swap', run);
}
