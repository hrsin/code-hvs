// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attach } from '@core/behaviors/scrollTo';
import { stubMatchMedia } from '../helpers/dom';

afterEach(() => {
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('scrollTo behavior', () => {
  it('handles the click itself: scrolls to the target and focuses it', () => {
    stubMatchMedia({ reduced: true });
    document.body.innerHTML = '<a href="#main" id="a">top</a><main id="main"></main>';
    const scroll = vi.fn();
    vi.stubGlobal('scrollTo', scroll);
    window.scrollTo = scroll as unknown as typeof window.scrollTo;
    const a = document.getElementById('a')!;
    const off = attach(a);
    const e = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    a.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(scroll).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
    expect(document.activeElement?.id).toBe('main');
    expect(document.getElementById('main')!.getAttribute('tabindex')).toBe('-1');
    off();
    const e2 = new MouseEvent('click', { bubbles: true, cancelable: true });
    a.dispatchEvent(e2);
    expect(e2.defaultPrevented).toBe(false);
  });

  it('ignores non-hash links and missing targets', () => {
    document.body.innerHTML = '<a href="/x" id="a"></a><a href="#nope" id="b"></a>';
    attach(document.getElementById('a')!)();
    const b = document.getElementById('b')!;
    attach(b);
    const e = new MouseEvent('click', { cancelable: true });
    b.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
  });
});
