// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { createMenu } from '@core/nav/menu';
import { matchActive, normalizePath } from '@core/nav/activeLink';
import { DEFAULT_NAV_SCROLL, initialScrollState, nextScrollState } from '@core/nav/scrollState';
import { isScrollLocked, lockScroll } from '@core/utils/scrollLock';

describe('matchActive', () => {
  const hrefs = ['/projects', '/experience', '/skills', '/contact'];
  it('matches exact and section paths, ignoring trailing slashes', () => {
    expect(matchActive('/projects', hrefs)).toBe('/projects');
    expect(matchActive('/projects/', hrefs)).toBe('/projects');
    expect(matchActive('/projects/six-layer-ecu', hrefs)).toBe('/projects');
    expect(matchActive('/skills', hrefs)).toBe('/skills');
  });
  it('does not match lookalike prefixes or unrelated routes', () => {
    expect(matchActive('/projectsx', hrefs)).toBeNull();
    expect(matchActive('/', hrefs)).toBeNull();
    expect(matchActive('/lab', hrefs)).toBeNull();
  });
  it('root matches only itself; the longest match wins', () => {
    expect(matchActive('/', ['/', '/a'])).toBe('/');
    expect(matchActive('/a', ['/', '/a'])).toBe('/a');
    expect(matchActive('/a/b/c', ['/a', '/a/b'])).toBe('/a/b');
  });
  it('normalizePath keeps root', () => {
    expect(normalizePath('///')).toBe('/');
    expect(normalizePath('/x//')).toBe('/x');
  });
});

describe('nextScrollState', () => {
  const o = DEFAULT_NAV_SCROLL;
  it('glass past the threshold; never hidden near the top', () => {
    const s = nextScrollState(initialScrollState(0), o.glassAt + 1);
    expect(s.scrolled).toBe(true);
    expect(s.hidden).toBe(false);
  });
  it('hides scrolling down, shows scrolling up', () => {
    let s = initialScrollState(200);
    s = nextScrollState(s, 300);
    expect(s.hidden).toBe(true);
    s = nextScrollState(s, 250);
    expect(s.hidden).toBe(false);
  });
  it('ignores jitter below delta', () => {
    let s = nextScrollState(initialScrollState(200), 300);
    s = nextScrollState(s, 300 - (o.delta - 1));
    expect(s.hidden).toBe(true);
    expect(s.lastY).toBe(300);
  });
});

describe('scrollLock', () => {
  it('nests, releases idempotently and toggles the html attribute', () => {
    const a = lockScroll();
    const b = lockScroll();
    expect(document.documentElement.hasAttribute('data-scroll-lock')).toBe(true);
    a();
    a();
    expect(isScrollLocked()).toBe(true);
    b();
    expect(isScrollLocked()).toBe(false);
    expect(document.documentElement.hasAttribute('data-scroll-lock')).toBe(false);
  });
});

describe('createMenu', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  function setup() {
    document.body.innerHTML = `
      <header id="h"><button id="t" aria-expanded="false"></button>
        <div id="p"><a href="/a">A</a><a href="/b">B</a></div></header>
      <main id="m"><a href="/x">X</a></main>`;
    const root = document.getElementById('h')!;
    const toggle = document.getElementById('t') as HTMLButtonElement;
    const panel = document.getElementById('p')!;
    const changes: boolean[] = [];
    const menu = createMenu({ root, toggle, panel, onChange: (o) => changes.push(o) });
    return { root, toggle, panel, menu, changes, main: document.getElementById('m')! };
  }

  it('starts closed with an inert panel', () => {
    const { panel, menu } = setup();
    expect(menu.isOpen()).toBe(false);
    expect(panel.inert).toBe(true);
    menu.destroy();
  });

  it('opens: aria, focus, inert page, scroll lock; Escape restores everything', () => {
    const { root, toggle, panel, menu, main, changes } = setup();
    toggle.click();
    expect(root.dataset.menuOpen).toBe('true');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-label')).toBe('Close menu');
    expect(panel.inert).toBe(false);
    expect(main.inert).toBe(true);
    expect(document.activeElement?.textContent).toBe('A');
    expect(isScrollLocked()).toBe(true);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(menu.isOpen()).toBe(false);
    expect(main.inert).toBe(false);
    expect(panel.inert).toBe(true);
    expect(document.activeElement).toBe(toggle);
    expect(isScrollLocked()).toBe(false);
    expect(changes).toEqual([true, false]);
    menu.destroy();
  });

  it('wraps Tab from the last panel link to the toggle', () => {
    const { toggle, panel, menu } = setup();
    menu.open();
    (panel.lastElementChild as HTMLElement).focus();
    const e = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    document.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(toggle);
    menu.destroy();
  });

  it('a link click closes without moving focus to the toggle; destroy unlocks', () => {
    const { toggle, panel, menu } = setup();
    menu.open();
    (panel.firstElementChild as HTMLElement).addEventListener('click', (e) => e.preventDefault());
    (panel.firstElementChild as HTMLElement).click();
    expect(menu.isOpen()).toBe(false);
    expect(document.activeElement).not.toBe(toggle);
    menu.open();
    menu.destroy();
    expect(isScrollLocked()).toBe(false);
  });
});
