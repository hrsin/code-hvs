import { afterEach, describe, expect, it, vi } from 'vitest';

const trigger = { kill: vi.fn() };
const ScrollTrigger = {
  create: vi.fn(() => trigger),
  maxScroll: vi.fn(() => 4200),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
};
const registerPlugin = vi.fn();
vi.mock('gsap', () => ({ gsap: { registerPlugin } }));
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger }));

const { scrollTriggerDriver } = await import('@core/motion/scrollDriver');

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('scrollTriggerDriver', () => {
  it('registers ScrollTrigger and reads scroll and metrics from the window', () => {
    const driver = scrollTriggerDriver();
    expect(registerPlugin).toHaveBeenCalledWith(ScrollTrigger);
    vi.stubGlobal('scrollY', 640);
    vi.stubGlobal('innerHeight', 900);
    expect(driver.scroll()).toBe(640);
    expect(driver.metrics()).toEqual({ viewport: 900, maxScroll: 4200 });
    expect(ScrollTrigger.maxScroll).toHaveBeenCalledWith(window);
  });

  it('listens with one page-spanning trigger plus the global refresh event', () => {
    const onScroll = vi.fn();
    const onRefresh = vi.fn();
    scrollTriggerDriver().listen(onScroll, onRefresh);
    expect(ScrollTrigger.create).toHaveBeenCalledOnce();
    expect(ScrollTrigger.create).toHaveBeenCalledWith({
      start: 0,
      end: 'max',
      onUpdate: onScroll,
    });
    expect(ScrollTrigger.addEventListener).toHaveBeenCalledWith('refresh', onRefresh);
  });

  it('cleanup removes the refresh listener and kills the trigger', () => {
    const onRefresh = vi.fn();
    const stop = scrollTriggerDriver().listen(vi.fn(), onRefresh);
    expect(trigger.kill).not.toHaveBeenCalled();
    stop();
    expect(ScrollTrigger.removeEventListener).toHaveBeenCalledWith('refresh', onRefresh);
    expect(trigger.kill).toHaveBeenCalledOnce();
  });
});
