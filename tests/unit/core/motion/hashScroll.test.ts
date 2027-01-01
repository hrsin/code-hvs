// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubMatchMedia } from '../../helpers/dom';

const lenis = vi.hoisted(() => ({
  current: null as null | { scrollTo: ReturnType<typeof vi.fn> },
}));
vi.mock('@core/motion/lenis', () => ({
  getSmoothScroll: () => (lenis.current ? { lenis: lenis.current } : null),
}));

const { hashTarget, matrixShiftY, scrollToTarget, targetTop } =
  await import('@core/motion/hashScroll');

afterEach(() => {
  document.body.innerHTML = '';
  lenis.current = null;
  vi.restoreAllMocks();
});

const place = (top: number, margin = '0px') => {
  document.body.innerHTML = '<section id="bms">x</section><section id="a%20b"></section>';
  const el = document.getElementById('bms')!;
  el.style.scrollMarginTop = margin;
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ top } as DOMRect);
  return el;
};

describe('hashTarget', () => {
  it('finds the element a hash names, decoding it; null otherwise', () => {
    place(0);
    expect(hashTarget('#bms')?.id).toBe('bms');
    expect(hashTarget('#a%20b')).toBeNull(); // decoded to "a b", which is not that id
    expect(hashTarget('#')).toBeNull();
    expect(hashTarget('')).toBeNull();
    expect(hashTarget('#%E0%A4%A')).toBeNull(); // malformed escape does not throw
  });
});

describe('targetTop', () => {
  it('subtracts the scroll margin (the nav offset) and never goes above the top', () => {
    expect(targetTop(place(500, '80px'))).toBe(420);
    expect(targetTop(place(20, '80px'))).toBe(0);
  });

  it('aims at the layout position, not where an unfinished reveal has moved it', () => {
    const el = place(524, '80px');
    // The section is still in its reveal's "before" state: 24px low, about to slide up.
    document.body.style.transform = 'matrix(1, 0, 0, 1, 0, 24)';
    el.style.translate = '0px 0px';
    expect(targetTop(el)).toBe(420);
    document.body.style.removeProperty('transform');
  });
});

describe('matrixShiftY', () => {
  it('reads the y translation of matrix and matrix3d, 0 otherwise', () => {
    expect(matrixShiftY('matrix(1, 0, 0, 1, 5, 24)')).toBe(24);
    expect(matrixShiftY('matrix3d(1,0,0,0, 0,1,0,0, 0,0,1,0, 7,-12,0,1)')).toBe(-12);
    expect(matrixShiftY('none')).toBe(0);
    expect(matrixShiftY('translateY(9px)')).toBe(0);
  });
});

describe('scrollToTarget', () => {
  it('native: smooth unless reduced motion, then focuses the target', async () => {
    stubMatchMedia({ reduced: false });
    const el = place(300, '64px');
    const scroll = vi.fn();
    window.scrollTo = scroll as unknown as typeof window.scrollTo;
    await scrollToTarget(el);
    expect(scroll).toHaveBeenCalledWith({ top: 236, behavior: 'smooth' });
    expect(document.activeElement).toBe(el);
    expect(el.getAttribute('tabindex')).toBe('-1');
  });

  it('Lenis: eases there and focuses only on completion; focus can be skipped', async () => {
    stubMatchMedia({ reduced: false });
    const el = place(300);
    let complete = () => {};
    lenis.current = {
      scrollTo: vi.fn((_y: number, o: { onComplete: () => void }) => (complete = o.onComplete)),
    };
    const arrived = scrollToTarget(el);
    expect(lenis.current.scrollTo).toHaveBeenCalledWith(
      300,
      expect.objectContaining({ immediate: false, force: true }),
    );
    expect(document.activeElement).not.toBe(el);
    complete();
    await arrived;
    expect(document.activeElement).toBe(el);

    (document.activeElement as HTMLElement).blur();
    const quiet = scrollToTarget(el, { smooth: false, focus: false });
    expect(lenis.current.scrollTo).toHaveBeenLastCalledWith(
      300,
      expect.objectContaining({ immediate: true }),
    );
    complete();
    await quiet;
    expect(document.activeElement).not.toBe(el);
  });
});
