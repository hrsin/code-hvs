// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { attach } from '@core/behaviors/soundToggle';
import { isSoundEnabled, resetSoundForTests, setSoundEnabled } from '@core/behaviors/sound';

describe('soundToggle behavior', () => {
  afterEach(() => {
    localStorage.clear();
    resetSoundForTests();
    document.body.innerHTML = '';
  });

  it('mirrors and flips the global mute; other toggles stay in sync; cleanup detaches', () => {
    document.body.innerHTML = '<button id="a"></button><button id="b"></button>';
    const a = document.getElementById('a') as HTMLButtonElement;
    const b = document.getElementById('b') as HTMLButtonElement;
    const offA = attach(a);
    const offB = attach(b);
    expect(a.getAttribute('aria-pressed')).toBe('false');
    a.click();
    expect(isSoundEnabled()).toBe(true);
    expect(b.getAttribute('aria-pressed')).toBe('true');
    expect(b.dataset.sound).toBe('on');
    offA();
    a.click();
    expect(isSoundEnabled()).toBe(true);
    setSoundEnabled(false);
    expect(b.getAttribute('aria-pressed')).toBe('false');
    offB();
  });

  it('ignores non-buttons', () => {
    const div = document.createElement('div');
    attach(div)();
    expect(div.hasAttribute('aria-pressed')).toBe(false);
  });
});
