// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { onReducedMotionChange, prefersReducedMotion } from '@core/motion/reducedMotion';
import { stubMatchMedia } from '../../helpers/dom';

afterEach(() => vi.unstubAllGlobals());

describe('reducedMotion', () => {
  it('reads the current preference', () => {
    stubMatchMedia({ reduced: true });
    expect(prefersReducedMotion()).toBe(true);
  });

  it('subscribes live and unsubscribes', () => {
    const mm = stubMatchMedia({ reduced: false });
    const seen: boolean[] = [];
    const off = onReducedMotionChange((r) => seen.push(r));
    mm.set({ reduced: true });
    expect(seen).toEqual([false, true]);
    off();
    expect(mm.listenerCount()).toBe(0);
    mm.set({ reduced: false });
    expect(seen).toEqual([false, true]);
  });

  it('assumes motion is allowed without matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined);
    const original = window.matchMedia;
    // @ts-expect-error simulate an engine without matchMedia
    delete window.matchMedia;
    expect(prefersReducedMotion()).toBe(false);
    const seen: boolean[] = [];
    onReducedMotionChange((r) => seen.push(r))();
    expect(seen).toEqual([false]);
    window.matchMedia = original;
  });
});
