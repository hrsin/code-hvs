/**
 * The DotLine tooltip: follows the pointer, and the arrow keys (Home/End too) when the chart has
 * focus. Escape, blur and pointer-leave hide it. Built with textContent, never innerHTML. Wired
 * per page with Astro's swap events, like the heatmap. The tip stays inside the plot at both ends,
 * and a value that was not recorded (y null) shows "–" with no marker.
 */
interface Point {
  l: string;
  v: string;
  x: number;
  y: number | null;
}

function setUp(root: HTMLElement): () => void {
  const svg = root.querySelector<SVGSVGElement>('[data-dotline-svg]');
  const tip = root.querySelector<HTMLElement>('[data-dotline-tip]');
  const mark = root.querySelector<SVGCircleElement>('[data-dotline-mark]');
  const live = root.querySelector<HTMLElement>('[data-dotline-live]');
  const points = JSON.parse(root.dataset.points ?? '[]') as Point[];
  if (!svg || !tip || !mark || points.length === 0) return () => {};
  const box = svg.viewBox.baseVal;
  let index = -1;

  const show = (i: number) => {
    index = Math.max(0, Math.min(points.length - 1, i));
    const p = points[index]!;
    mark.setAttribute('cx', String(p.x * box.width));
    mark.setAttribute('cy', String((p.y ?? 0) * box.height));
    mark.setAttribute('visibility', p.y === null ? 'hidden' : 'visible');
    // Unhide before writing, so the box measures with its new text; the tip itself is
    // aria-hidden and the always-present live region is what a screen reader announces.
    tip.hidden = false;
    const value = document.createElement('b');
    value.textContent = p.v;
    tip.replaceChildren(value, document.createElement('br'), p.l);
    if (live) live.textContent = `${p.v}, ${p.l}`;
    tip.style.top = `${(p.y ?? 0.5) * 100}%`;
    // Centred on the point, but held inside the plot so the first and last tips aren't cut off.
    const plot = svg.getBoundingClientRect().width;
    const half = tip.offsetWidth / 2;
    const left = plot > 2 * half ? Math.min(plot - half, Math.max(half, p.x * plot)) : plot / 2;
    tip.style.left = `${left}px`;
  };
  const hide = () => {
    tip.hidden = true;
    mark.setAttribute('visibility', 'hidden');
  };
  const onMove = (e: PointerEvent) => {
    const r = svg.getBoundingClientRect();
    if (r.width === 0) return;
    const at = (e.clientX - r.left) / r.width;
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(p.x - at) < Math.abs(points[best]!.x - at)) best = i;
    });
    show(best);
  };
  const onKey = (e: KeyboardEvent) => {
    const moves: Record<string, number> = {
      ArrowLeft: index - 1,
      ArrowRight: index < 0 ? points.length - 1 : index + 1,
      Home: 0,
      End: points.length - 1,
    };
    if (e.key === 'Escape') return hide();
    const next = moves[e.key];
    if (next === undefined) return;
    e.preventDefault();
    show(next);
  };

  const stop = new AbortController();
  const opts = { signal: stop.signal };
  svg.addEventListener('pointermove', onMove, opts);
  svg.addEventListener('pointerleave', hide, opts);
  svg.addEventListener('keydown', onKey, opts);
  svg.addEventListener('blur', hide, opts);
  return () => stop.abort();
}

let cleanups: (() => void)[] = [];
let booted = false;

export function bootDotLines(): void {
  const run = () => {
    cleanups = [...document.querySelectorAll<HTMLElement>('[data-dotline]')].map(setUp);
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
