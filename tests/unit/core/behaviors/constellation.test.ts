import { afterEach, describe, expect, it } from 'vitest';
import { attach } from '@core/behaviors/constellation';

afterEach(() => {
  document.body.innerHTML = '';
});

const NEIGHBOURS = {
  's-py': ['p-web', 'r-bms'],
  'p-web': ['s-py'],
  'r-bms': ['s-py', 's-can'],
  's-can': ['r-bms'],
};

function setup() {
  document.body.innerHTML = `
    <div id="root">
      <ul><li data-graph-id="s-py"><a href="/p" id="link">Used in web</a></li></ul>
      <button data-constellation-toggle aria-expanded="false">Show map</button>
      <div data-constellation-panel hidden>
        <svg>
          <path data-edge="s-py p-web"></path><path data-edge="s-py r-bms"></path>
          <path data-edge="s-can r-bms"></path>
          <g data-node="s-py" id="py"><circle></circle></g><g data-node="p-web"></g>
          <g data-node="r-bms"></g><g data-node="s-can"></g>
        </svg>
      </div>
    </div>`;
  const root = document.getElementById('root')!;
  return { root, off: attach(root, { neighbours: NEIGHBOURS }) };
}

const lit = (sel: string) =>
  [...document.querySelectorAll<HTMLElement>(`${sel}[data-lit]`)].map(
    (e) => e.dataset.node ?? e.dataset.edge,
  );

describe('constellation', () => {
  it('the toggle shows / hides the map with aria-expanded', () => {
    const { root } = setup();
    const btn = root.querySelector('button')!;
    const panel = root.querySelector<HTMLElement>('[data-constellation-panel]')!;
    btn.click();
    expect(panel.hidden).toBe(false);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(root.hasAttribute('data-open')).toBe(true);
    btn.click();
    expect(panel.hidden).toBe(true);
    expect(btn.getAttribute('aria-expanded')).toBe('false');
  });

  it('pointing at a node lights it, its neighbours and its edges only', () => {
    setup();
    document
      .querySelector('#py circle')!
      .dispatchEvent(new Event('pointerover', { bubbles: true }));
    expect(lit('[data-node]').sort()).toEqual(['p-web', 'r-bms', 's-py']);
    expect(lit('[data-edge]')).toEqual(['s-py p-web', 's-py r-bms']);
    expect(document.getElementById('root')!.dataset.highlight).toBe('s-py');
    document.querySelector('#py circle')!.dispatchEvent(new Event('pointerout', { bubbles: true }));
    expect(lit('[data-node]')).toEqual([]);
  });

  it('focusing a list entry highlights the same node (the keyboard route); cleanup clears', () => {
    const { off, root } = setup();
    document.getElementById('link')!.focus();
    expect(lit('[data-node]').sort()).toEqual(['p-web', 'r-bms', 's-py']);
    document.getElementById('link')!.blur();
    expect(lit('[data-node]')).toEqual([]);
    document.getElementById('link')!.focus();
    off();
    expect(lit('[data-node]')).toEqual([]);
    root.querySelector('button')!.click();
    expect(root.querySelector<HTMLElement>('[data-constellation-panel]')!.hidden).toBe(true);
  });
});
