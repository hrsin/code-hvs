// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import * as viewSelect from '@core/behaviors/viewSelect';

const page = () => {
  document.body.innerHTML = `
    <nav data-keep-view><a href="?range=7d">7</a><a href="/lab">lab</a></nav>
    <div data-mode-root><a href="?range=30d&view=health#pages">pages</a>
      <div id="root">
        <select name="visits" data-view-select>
          <option value="7d">a</option><option value="5w">b</option><option value="6m">c</option>
        </select>
        <div data-view-panel="7d"></div>
        <div data-view-panel="5w" hidden></div>
        <div data-view-panel="6m" hidden></div>
      </div></div>`;
  return {
    root: document.getElementById('root')!,
    select: document.querySelector('select')!,
    hidden: () =>
      [...document.querySelectorAll<HTMLElement>('[data-view-panel]')].map((p) => p.hidden),
    links: () => [...document.querySelectorAll('a')].map((a) => a.getAttribute('href')),
  };
};
const choose = (s: HTMLSelectElement, value: string) => {
  s.value = value;
  s.dispatchEvent(new Event('change', { bubbles: true }));
};

describe('viewSelect', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    history.replaceState(null, '', '/');
  });

  it('shows the chosen panel, and keeps the choice in the address and the links', () => {
    history.replaceState(null, '', '/lab/analytics?range=30d');
    const p = page();
    const stop = viewSelect.attach(p.root);
    expect(p.hidden()).toEqual([false, true, true]);
    choose(p.select, '6m');
    expect(p.hidden()).toEqual([true, true, false]);
    expect(location.search).toBe('?range=30d&visits=6m');
    expect(p.links()).toEqual([
      '?range=7d&visits=6m',
      '/lab',
      '?range=30d&view=health&visits=6m#pages',
    ]);
    choose(p.select, '7d');
    expect(location.search).toBe('?range=30d');
    expect(p.links()[0]).toBe('?range=7d');
    stop();
    choose(p.select, '5w');
    expect(p.hidden()).toEqual([false, true, true]);
  });

  it('follows a select the server or the browser has already set', () => {
    const p = page();
    p.select.value = '5w';
    viewSelect.attach(p.root);
    expect(p.hidden()).toEqual([true, false, true]);
    expect(p.links()[0]).toBe('?range=7d&visits=5w');
  });

  it('does nothing without a select', () => {
    const el = document.createElement('div');
    expect(() => viewSelect.attach(el)()).not.toThrow();
  });
});
