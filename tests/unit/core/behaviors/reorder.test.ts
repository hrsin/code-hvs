// @vitest-environment jsdom
/** ADR-080: dragging cards into each other's places, by pointer or keys, saved in a cookie. */
import { afterEach, describe, expect, it } from 'vitest';
import * as reorder from '@core/behaviors/reorder';
import { applyOrder, layoutCookie, moveItem, parseOrder } from '@core/behaviors/reorderOrder';
import { el, setupBehaviorTest } from '../../helpers/behavior';

let ctx: ReturnType<typeof setupBehaviorTest>;
afterEach(() => {
  ctx?.teardown();
  document.cookie = `${layoutCookie('audience')}=; Path=/; Max-Age=0`;
});

describe('orders', () => {
  it('moves an item and shifts the rest', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
    expect(moveItem(['a'], 3, 0)).toEqual(['a']);
  });

  it('applies a saved order, dropping unknown ids; a new one follows its default neighbour', () => {
    expect(applyOrder(['a', 'b', 'c'], ['c', 'a', 'b'])).toEqual(['c', 'a', 'b']);
    expect(applyOrder(['a', 'b', 'c'], ['zz', 'b'])).toEqual(['a', 'b', 'c']);
    expect(applyOrder(['a', 'b', 'c', 'new'], ['c', 'b', 'a'])).toEqual(['c', 'new', 'b', 'a']);
    expect(applyOrder(['new', 'a', 'b'], ['b', 'a'])).toEqual(['new', 'b', 'a']);
    expect(applyOrder(['a', 'b'], [])).toEqual(['a', 'b']);
  });

  it('reads only clean ids from the cookie', () => {
    expect(parseOrder('traffic%2Cconversions,<x>,ok')).toEqual(['traffic', 'conversions', 'ok']);
    expect(parseOrder('%E0%A4%A')).toEqual([]);
    expect(parseOrder(undefined)).toEqual([]);
    expect(layoutCookie('audience')).toBe('lab_layout_audience');
  });
});

const panel = () =>
  el(
    `<section data-default-order="a,b,c">
      <div data-id="a" data-label="A"><button data-reorder-handle>A</button></div>
      <div data-id="b" data-label="B"><button data-reorder-handle>B</button></div>
      <div data-id="c" data-label="C"><button data-reorder-handle>C</button></div>
    </section>
    <p data-reorder-status></p>
    <button data-reorder-reset>reset</button>`,
  );
const ids = (root: HTMLElement) => [...root.children].map((c) => (c as HTMLElement).dataset.id);

describe('reorder behavior', () => {
  it('moves a card with the arrow keys, saves, says so, and resets', () => {
    ctx = setupBehaviorTest({ reduced: true });
    history.replaceState(null, '', '/lab/analytics'); // the cookie is scoped to /lab
    const root = panel();
    const cleanup = reorder.attach(root, { panel: 'audience' });
    const grip = root.querySelector<HTMLElement>('[data-id="a"] button')!;
    grip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(ids(root)).toEqual(['b', 'a', 'c']);
    expect(document.cookie).toContain('lab_layout_audience=b%2Ca%2Cc');
    expect(document.querySelector('[data-reorder-status]')!.textContent).toBe(
      'A moved to place 2 of 3',
    );
    document.querySelector<HTMLElement>('[data-reorder-reset]')!.click();
    expect(ids(root)).toEqual(['a', 'b', 'c']);
    expect(document.cookie).not.toContain('lab_layout_audience');
    cleanup();
    history.replaceState(null, '', '/');
  });

  it('does nothing without a panel name', () => {
    ctx = setupBehaviorTest();
    const root = panel();
    const cleanup = reorder.attach(root, {});
    root
      .querySelector<HTMLElement>('[data-id="a"] button')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(ids(root)).toEqual(['a', 'b', 'c']);
    cleanup();
  });
});
