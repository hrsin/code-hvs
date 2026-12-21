/**
 * modeSwap (ADR-079): turns the dashboard's side links (`[data-mode-link="<side>"]`) into an
 * in-place swap between panels (`[data-mode-panel="<side>"]`). Cards leave and arrive one after
 * another in order of distance from the clicked link, through a blur. The stage's `data-mode`
 * changes at once, so its colours move with the swap. The address follows (replaceState), and
 * links under `[data-keep-view]` or the stage keep the side. A polite live region
 * (`[data-mode-status]`) names the side shown. Under reduced motion the swap is instant.
 * Without JS the links simply load the other side.
 */
import { durMs } from '@design/generated/tokens';
import { prefersReducedMotion } from '../motion/reducedMotion';
import { requestFrame } from '../utils/raf';
import { noop, type Cleanup } from './types';

export const name = 'modeSwap';

/** Each card's delay (ms): nearest first, the farthest at `spread`. */
export function staggerByDistance(
  origin: { x: number; y: number },
  centres: { x: number; y: number }[],
  spread: number,
): number[] {
  const d = centres.map((c) => Math.hypot(c.x - origin.x, c.y - origin.y));
  const far = Math.max(...d, 1);
  return d.map((n) => Math.round((n / far) * spread));
}

/** `?range=30d&view=health` with the side set (the default side leaves `view` out). */
export function withView(search: string, side: string, fallback = 'audience'): string {
  const q = new URLSearchParams(search);
  if (side === fallback) q.delete('view');
  else q.set('view', side);
  const s = q.toString();
  return s ? `?${s}` : '?';
}

const centre = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

export function attach(root: HTMLElement): Cleanup {
  if (!root.querySelector('[data-mode-link]')) return noop;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const later = (fn: () => void, ms: number) => {
    const t = setTimeout(() => {
      timers.delete(t);
      fn();
    }, ms);
    timers.add(t);
  };
  let busy = false;

  const cellsOf = (panel: HTMLElement) => [...panel.children] as HTMLElement[];
  const stagger = (panel: HTMLElement, origin: { x: number; y: number }, spread: number) => {
    const cells = cellsOf(panel);
    const delays = staggerByDistance(
      origin,
      cells.map((c) => centre(c.getBoundingClientRect())),
      spread,
    );
    cells.forEach((c, i) => c.style.setProperty('--d', `${delays[i]}ms`));
  };
  const keepSide = (side: string) => {
    const links = document.querySelectorAll<HTMLAnchorElement>(
      '[data-keep-view] a[href^="?"], [data-mode-root] a[href^="?"]',
    );
    for (const a of links) {
      const [query = '', hash] = (a.getAttribute('href') ?? '').split('#');
      a.setAttribute('href', withView(query, side) + (hash ? `#${hash}` : ''));
    }
    const url = new URL(location.href);
    url.search = withView(url.search, side);
    history.replaceState(history.state, '', url);
  };

  const swap = (link: HTMLElement, side: string) => {
    const from = root.dataset.mode ?? '';
    const out = root.querySelector<HTMLElement>(`[data-mode-panel="${from}"]`);
    const inc = root.querySelector<HTMLElement>(`[data-mode-panel="${side}"]`);
    if (!out || !inc) return;
    busy = true;
    root.dataset.mode = side;
    const sw = link.closest<HTMLElement>('[data-mode-switch]');
    if (sw) sw.dataset.at = side;
    for (const l of root.querySelectorAll<HTMLElement>('[data-mode-link]')) {
      if (l === link) l.setAttribute('aria-current', 'true');
      else l.removeAttribute('aria-current');
    }
    keepSide(side);
    const status = root.querySelector('[data-mode-status]');
    if (status) status.textContent = `Showing ${link.textContent?.trim() ?? side}`;

    const done = () => {
      for (const c of cellsOf(inc)) c.style.removeProperty('--d');
      busy = false;
    };
    if (prefersReducedMotion()) {
      out.hidden = true;
      inc.hidden = false;
      return done();
    }
    const origin = centre(link.getBoundingClientRect());
    const spread = durMs.slow;
    stagger(out, origin, spread);
    out.classList.add('is-leaving');
    later(() => {
      out.hidden = true;
      out.classList.remove('is-leaving');
      for (const c of cellsOf(out)) c.style.removeProperty('--d');
      inc.classList.add('is-entering');
      inc.hidden = false;
      stagger(inc, origin, spread);
      void inc.offsetWidth; // commit the hidden start before it eases in
      requestFrame(() => inc.classList.remove('is-entering'));
      later(done, durMs.base + spread);
    }, durMs.base + spread);
  };

  const onClick = (e: MouseEvent) => {
    const link = (e.target as Element | null)?.closest<HTMLElement>('[data-mode-link]');
    if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const side = link.dataset.modeLink ?? '';
    if (busy || side === root.dataset.mode) return;
    swap(link, side);
  };
  root.addEventListener('click', onClick);
  return () => {
    root.removeEventListener('click', onClick);
    timers.forEach(clearTimeout);
    timers.clear();
  };
}
