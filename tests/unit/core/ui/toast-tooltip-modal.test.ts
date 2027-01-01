// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as modal from '@core/behaviors/modal';
import * as tooltip from '@core/behaviors/tooltip';
import { clearToasts, dismissToast, showToast } from '@core/ui/toast';
import { setupBehaviorTest } from '../../helpers/behavior';

let ctx: ReturnType<typeof setupBehaviorTest>;
afterEach(() => {
  clearToasts();
  ctx?.teardown();
});

const key = (k: string, init: KeyboardEventInit = {}) =>
  new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });

describe('toast queue', () => {
  const region = () => {
    document.body.innerHTML =
      '<section data-toast-region aria-live="polite"><ol role="list"></ol></section>';
    return document.querySelector('ol')!;
  };

  it('renders into the live region and auto-dismisses after the timeout', () => {
    ctx = setupBehaviorTest();
    const list = region();
    const el = showToast('Saved', { tone: 'success', timeout: 1000 })!;
    expect(list.contains(el)).toBe(true);
    expect(el.dataset.tone).toBe('success');
    expect(el.getAttribute('role')).toBeNull(); // polite region announces it
    vi.advanceTimersByTime(1000);
    expect(el.hasAttribute('data-leaving')).toBe(true);
    vi.advanceTimersByTime(300);
    expect(list.contains(el)).toBe(false);
  });

  it('danger toasts are alerts; hover pauses the timer; at most 3 stay', () => {
    ctx = setupBehaviorTest();
    const list = region();
    const alert = showToast('Failed', { tone: 'danger', timeout: 1000 })!;
    expect(alert.getAttribute('role')).toBe('alert');
    alert.dispatchEvent(new Event('pointerenter'));
    vi.advanceTimersByTime(5000);
    expect(alert.hasAttribute('data-leaving')).toBe(false);
    alert.dispatchEvent(new Event('pointerleave'));
    vi.advanceTimersByTime(1000);
    expect(alert.hasAttribute('data-leaving')).toBe(true);

    const items = [1, 2, 3, 4].map((n) => showToast(`m${n}`, { timeout: 0 })!);
    expect(items[0]!.hasAttribute('data-leaving')).toBe(true);
    expect(items.slice(1).every((t) => !t.hasAttribute('data-leaving'))).toBe(true);
    items.forEach(dismissToast);
    vi.runAllTimers();
    expect(list.children).toHaveLength(0);
  });

  it('dismiss button closes it; no region means no toast', () => {
    ctx = setupBehaviorTest();
    region();
    const el = showToast('x', { timeout: 0 })!;
    el.querySelector<HTMLButtonElement>('.toast__close')!.click();
    expect(el.hasAttribute('data-leaving')).toBe(true);
    document.body.innerHTML = '';
    expect(showToast('nowhere')).toBeNull();
  });
});

describe('tooltip behavior', () => {
  it('links the trigger, opens on focus/hover, Escape dismisses, cleans up', () => {
    ctx = setupBehaviorTest();
    document.body.innerHTML =
      '<span class="tip"><button>i</button><span role="tooltip">Help</span></span>';
    const el = document.querySelector<HTMLElement>('.tip')!;
    const btn = el.querySelector('button')!;
    const cleanup = tooltip.attach(el);
    const tipId = el.querySelector('[role=tooltip]')!.id;
    expect(btn.getAttribute('aria-describedby')).toBe(tipId);
    btn.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(el.hasAttribute('data-open')).toBe(true);
    btn.dispatchEvent(key('Escape'));
    expect(el.hasAttribute('data-open')).toBe(false);
    el.dispatchEvent(new Event('pointerenter'));
    expect(el.hasAttribute('data-open')).toBe(true);
    el.dispatchEvent(new Event('pointerleave'));
    expect(el.hasAttribute('data-open')).toBe(false);
    cleanup();
    expect(btn.hasAttribute('aria-describedby')).toBe(false);
    expect(ctx.listeners.count()).toBe(0);
  });
});

describe('modal behavior', () => {
  function setup() {
    document.body.innerHTML =
      '<main id="page"><button id="open" data-modal-open="dlg">Open</button></main>' +
      '<dialog id="dlg"><div><button id="first">A</button><button id="last" data-modal-close>Close</button></div></dialog>';
    return {
      dialog: document.getElementById('dlg') as HTMLDialogElement,
      opener: document.getElementById('open')!,
      page: document.getElementById('page')!,
    };
  }

  it('opens from a trigger, inerts the page, traps Tab, Escape closes and restores focus', () => {
    ctx = setupBehaviorTest();
    const { dialog, opener, page } = setup();
    const cleanup = modal.attach(dialog);
    opener.focus();
    opener.click();
    expect(dialog.open).toBe(true);
    expect(page.inert).toBe(true);
    expect(document.documentElement.hasAttribute('data-modal-open')).toBe(true);
    expect(document.activeElement?.id).toBe('first');

    document.getElementById('last')!.focus();
    const tab = key('Tab');
    dialog.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(true);
    expect(document.activeElement?.id).toBe('first');
    const shiftTab = key('Tab', { shiftKey: true });
    dialog.dispatchEvent(shiftTab);
    expect(document.activeElement?.id).toBe('last');

    dialog.dispatchEvent(key('Escape'));
    expect(dialog.open).toBe(false);
    expect(page.inert).toBe(false);
    expect(document.documentElement.hasAttribute('data-modal-open')).toBe(false);
    expect(document.activeElement).toBe(opener);
    cleanup();
    expect(ctx.listeners.count()).toBe(0);
  });

  it('closes via [data-modal-close] and on cleanup while open', () => {
    ctx = setupBehaviorTest();
    const { dialog, opener, page } = setup();
    const cleanup = modal.attach(dialog);
    opener.click();
    document.getElementById('last')!.click();
    expect(dialog.open).toBe(false);
    opener.click();
    cleanup();
    expect(dialog.open).toBe(false);
    expect(page.inert).toBe(false);
  });
});
