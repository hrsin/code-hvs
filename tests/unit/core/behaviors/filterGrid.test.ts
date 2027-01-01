// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setupBehaviorTest } from '../../helpers/behavior';

const flip = vi.hoisted(() => ({ getState: vi.fn(() => 'state'), from: vi.fn() }));
vi.mock('gsap', () => ({
  gsap: { registerPlugin: () => {}, to: vi.fn(), fromTo: vi.fn() },
}));
vi.mock('gsap/Flip', () => ({
  Flip: {
    getState: flip.getState,
    from: (...a: unknown[]) => {
      flip.from(...a);
      return { progress: () => ({ kill: () => {} }) };
    },
  },
}));
vi.mock('@core/motion/easing', () => ({ dur: () => 0.3, ease: () => 'none' }));

const filterGrid = await import('@core/behaviors/filterGrid');

let ctx: ReturnType<typeof setupBehaviorTest>;
afterEach(() => {
  ctx?.teardown();
  flip.getState.mockClear();
  flip.from.mockClear();
  history.replaceState(null, '', '/projects');
});

function mount() {
  document.body.innerHTML = `<div id="g">
    <button data-filter="">All</button><button data-filter="embedded">Embedded</button>
    <button data-filter="web">Web</button>
    <ul><li data-filter-item data-categories="embedded pcb">A</li>
      <li data-filter-item data-categories="web ai">B</li>
      <li data-filter-item data-categories="embedded">C</li></ul>
    <div data-filter-empty hidden><button data-filter-reset>Show all</button></div>
    <p data-filter-status></p></div>`;
  const root = document.getElementById('g')!;
  const q = (s: string) => [...root.querySelectorAll<HTMLElement>(s)];
  return {
    root,
    button: (v: string) => root.querySelector<HTMLButtonElement>(`[data-filter="${v}"]`)!,
    shown: () =>
      q('[data-filter-item]')
        .filter((i) => i.style.display !== 'none')
        .map((i) => i.textContent),
    pressed: () =>
      q('[data-filter]')
        .filter((b) => b.getAttribute('aria-pressed') === 'true')
        .map((b) => b.textContent),
    empty: () => root.querySelector<HTMLElement>('[data-filter-empty]')!,
    status: () => root.querySelector('[data-filter-status]')!.textContent,
  };
}

describe('filterGrid', () => {
  it('parseFilter / filterUrl round-trip the ?c= param and keep the hash', () => {
    expect(filterGrid.parseFilter('?c=Embedded')).toBe('embedded');
    expect(filterGrid.parseFilter('?c=')).toBeNull();
    expect(filterGrid.parseFilter('')).toBeNull();
    expect(filterGrid.filterUrl('https://x.test/projects?q=1#top', 'web')).toBe(
      '/projects?q=1&c=web#top',
    );
    expect(filterGrid.filterUrl('https://x.test/projects?c=web', null)).toBe('/projects');
  });

  it('filters on click with FLIP, presses one button, syncs the URL and announces', () => {
    ctx = setupBehaviorTest();
    const g = mount();
    const cleanup = filterGrid.attach(g.root);
    expect(g.shown()).toEqual(['A', 'B', 'C']);
    expect(g.pressed()).toEqual(['All']);
    expect(g.status()).toBe('Showing all 3 projects.');
    expect(flip.from).not.toHaveBeenCalled(); // no animation on load

    g.button('embedded').click();
    expect(g.shown()).toEqual(['A', 'C']);
    expect(g.pressed()).toEqual(['Embedded']);
    expect(location.search).toBe('?c=embedded');
    expect(g.status()).toBe('Showing 2 projects in Embedded.');
    expect(flip.from).toHaveBeenCalledOnce();

    g.button('').click();
    expect(g.shown()).toEqual(['A', 'B', 'C']);
    expect(location.search).toBe('');
    cleanup();
    expect(g.shown()).toEqual(['A', 'B', 'C']);
    expect(ctx.listeners.count()).toBe(0);
  });

  it('a deep link restores the filter; an unknown one shows the empty state with a reset', () => {
    ctx = setupBehaviorTest();
    history.replaceState(null, '', '/projects?c=web');
    let g = mount();
    let cleanup = filterGrid.attach(g.root);
    expect(g.shown()).toEqual(['B']);
    expect(g.pressed()).toEqual(['Web']);
    expect(g.status()).toBe('Showing 1 project in Web.');
    expect(g.empty().hidden).toBe(true);
    cleanup();

    history.replaceState(null, '', '/projects?c=quantum');
    g = mount();
    cleanup = filterGrid.attach(g.root);
    expect(g.shown()).toEqual([]);
    expect(g.pressed()).toEqual([]);
    expect(g.empty().hidden).toBe(false);
    g.root.querySelector<HTMLElement>('[data-filter-reset]')!.click();
    expect(g.shown()).toHaveLength(3);
    expect(document.activeElement).toBe(g.button(''));
    cleanup();
  });

  it('reduced motion swaps without FLIP', () => {
    ctx = setupBehaviorTest({ reduced: true });
    const g = mount();
    const cleanup = filterGrid.attach(g.root);
    g.button('web').click();
    expect(g.shown()).toEqual(['B']);
    expect(flip.getState).not.toHaveBeenCalled();
    cleanup();
  });
});
