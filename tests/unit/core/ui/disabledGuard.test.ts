// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDisabledGuard } from '@core/ui/disabledGuard';

let off: () => void = () => {};
afterEach(() => {
  off();
  document.body.innerHTML = '';
});

describe('disabledGuard', () => {
  it('blocks clicks and Enter on aria-disabled / aria-busy controls only', () => {
    off = installDisabledGuard();
    document.body.innerHTML =
      '<button id="d" aria-disabled="true"><span id="inner">x</span></button>' +
      '<button id="b" aria-busy="true">x</button><button id="ok">x</button>';
    const spy = vi.fn();
    document.body.addEventListener('click', spy);
    document.getElementById('inner')!.click();
    document.getElementById('b')!.click();
    expect(spy).not.toHaveBeenCalled();
    document.getElementById('ok')!.click();
    expect(spy).toHaveBeenCalledTimes(1);

    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    document.getElementById('d')!.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.getElementById('d')!.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
  });
});
