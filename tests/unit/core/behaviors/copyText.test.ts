import { afterEach, describe, expect, it, vi } from 'vitest';
import * as copyText from '@core/behaviors/copyText';
import { clearToasts } from '@core/ui/toast';
import { setupBehaviorTest } from '../../helpers/behavior';

let ctx: ReturnType<typeof setupBehaviorTest>;
afterEach(() => {
  clearToasts();
  ctx?.teardown();
});

function page() {
  document.body.innerHTML =
    '<span id="mail">  me@example.test </span><button id="b">Copy</button>' +
    '<section data-toast-region aria-live="polite"><ol role="list"></ol></section>';
  return {
    btn: document.getElementById('b')!,
    toasts: () => [...document.querySelectorAll('.toast__msg')].map((t) => t.textContent),
  };
}

const flush = () => vi.advanceTimersByTimeAsync(0);

describe('copyText', () => {
  it('writes the trimmed source text, announces it, flashes success, cleans up', async () => {
    ctx = setupBehaviorTest();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const { btn, toasts } = page();
    const cleanup = copyText.attach(btn, { source: '#mail', done: 'Email copied' });

    btn.click();
    expect(btn.getAttribute('aria-busy')).toBe('true');
    await flush();
    expect(writeText).toHaveBeenCalledWith('me@example.test');
    expect(btn.hasAttribute('aria-busy')).toBe(false);
    expect(btn.getAttribute(copyText.STATE_ATTR)).toBe('success');
    expect(toasts()).toEqual(['Email copied']);
    await vi.advanceTimersByTimeAsync(2000);
    expect(btn.hasAttribute(copyText.STATE_ATTR)).toBe(false);

    cleanup(); // the toast keeps its own listeners; the button has none left
    btn.click();
    await flush();
    expect(writeText).toHaveBeenCalledOnce();
  });

  it('falls back to selecting the text when the clipboard refuses or is missing', async () => {
    ctx = setupBehaviorTest();
    const { btn, toasts } = page();
    for (const clipboard of [
      { writeText: vi.fn().mockRejectedValue(new Error('NotAllowed')) },
      undefined,
    ]) {
      vi.stubGlobal('navigator', { ...navigator, clipboard });
      window.getSelection()!.removeAllRanges();
      const cleanup = copyText.attach(btn, { source: '#mail', fallback: 'Selected' });
      btn.click();
      await flush();
      expect(window.getSelection()!.toString().trim()).toBe('me@example.test');
      expect(btn.hasAttribute(copyText.STATE_ATTR)).toBe(false);
      expect(toasts().at(-1)).toBe('Selected');
      cleanup();
    }
  });

  it('does nothing without a source', () => {
    ctx = setupBehaviorTest();
    const { btn } = page();
    copyText.attach(btn, {})();
    expect(ctx.listeners.count()).toBe(0);
  });
});
