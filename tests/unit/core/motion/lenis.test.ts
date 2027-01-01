// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { gsapStub } from '../../helpers/gsapMock';
import { stubMatchMedia } from '../../helpers/dom';
import { lockScroll } from '@core/utils/scrollLock';

vi.mock('gsap', async () => (await import('../../helpers/gsapMock')).gsapModule());
vi.mock('gsap/CustomEase', async () => (await import('../../helpers/gsapMock')).customEaseModule());
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: { update: vi.fn() } }));

const instances: FakeLenis[] = [];
class FakeLenis {
  stop = vi.fn();
  start = vi.fn();
  raf = vi.fn();
  scrollTo = vi.fn();
  resize = vi.fn();
  destroy = vi.fn();
  on = vi.fn();
  off = vi.fn();
  constructor(public opts: unknown) {
    instances.push(this);
  }
}
vi.mock('lenis', () => ({ default: FakeLenis }));

const { createSmoothScroll, destroySmoothScroll, shouldSmoothScroll } =
  await import('@core/motion/lenis');

afterEach(() => {
  destroySmoothScroll();
  instances.length = 0;
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('smooth scroll (Lenis)', () => {
  it('is skipped under reduced motion and on touch-only devices', () => {
    stubMatchMedia({ reduced: true });
    expect(shouldSmoothScroll()).toBe(false);
    expect(createSmoothScroll()).toBeNull();
    stubMatchMedia({ reduced: false, finePointer: false });
    expect(createSmoothScroll()).toBeNull();
    expect(instances).toHaveLength(0);
  });

  it('runs on the GSAP ticker, feeds ScrollTrigger, is a singleton and cleans up', () => {
    stubMatchMedia({ reduced: false, finePointer: true });
    const a = createSmoothScroll();
    expect(a).not.toBeNull();
    expect(createSmoothScroll()).toBe(a);
    expect(instances).toHaveLength(1);
    expect(gsapStub.ticker.add).toHaveBeenCalledTimes(1);
    expect(instances[0]!.on).toHaveBeenCalledWith('scroll', expect.any(Function));
    a!.jumpTo(1530);
    // Re-measured before the jump, so a longer new page is not clamped to the old limit.
    const l = instances[0]!;
    expect(l.resize).toHaveBeenCalled();
    expect(l.resize.mock.invocationCallOrder[0]!).toBeLessThan(
      l.scrollTo.mock.invocationCallOrder[0]!,
    );
    expect(l.scrollTo).toHaveBeenCalledWith(1530, { immediate: true, force: true });
    a!.destroy();
    expect(gsapStub.ticker.remove).toHaveBeenCalledTimes(1);
    expect(instances[0]!.destroy).toHaveBeenCalled();
  });

  it('pauses while the page scroll is locked', () => {
    stubMatchMedia({ reduced: false, finePointer: true });
    createSmoothScroll();
    const release = lockScroll();
    expect(instances[0]!.stop).toHaveBeenCalled();
    release();
    expect(instances[0]!.start).toHaveBeenCalled();
  });

  it('tears down when the user switches to reduced motion', () => {
    const media = stubMatchMedia({ reduced: false, finePointer: true });
    createSmoothScroll();
    media.set({ reduced: true });
    expect(instances[0]!.destroy).toHaveBeenCalled();
  });
});
