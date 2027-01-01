import { afterEach, describe, expect, it, vi } from 'vitest';
import { Scroller } from '@core/city/halcyon/camera/scroll';

afterEach(() => vi.restoreAllMocks());

const make = (leads?: boolean) => {
  const spacer = document.createElement('div');
  const scroller = new Scroller(
    spacer,
    document.createElement('div'),
    [6, 6, 6, 6],
    () => {},
    () => {},
    leads,
  );
  return { spacer, scroller };
};
const wheel = () => {
  const e = new WheelEvent('wheel', { deltaY: 120, cancelable: true });
  dispatchEvent(e);
  return e.defaultPrevented;
};

describe('the scroll of a city behind a film (ADR-136)', () => {
  it('moves the page when the city is what shows', () => {
    const to = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const { spacer, scroller } = make();
    scroller.fly(1, true);
    expect(to).toHaveBeenCalled();
    expect(spacer.style.height).not.toBe('');
    expect(wheel()).toBe(true);
    scroller.dispose();
  });

  it('leaves page and wheel alone behind a film, but knows its own place', () => {
    const to = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const { spacer, scroller } = make(false);
    scroller.fly(1, true);
    expect(to).not.toHaveBeenCalled();
    expect(scroller.section).toBe(1);
    expect(spacer.style.height).toBe('');
    expect(wheel()).toBe(false);
    scroller.dispose();
  });
});
