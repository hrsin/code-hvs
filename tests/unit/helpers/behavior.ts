/** Shared setup for behavior tests: fake clock (incl. rAF), media stubs, listener tracking. */
import { vi } from 'vitest';
import { stubMatchMedia, trackListeners } from './dom';

export function setupBehaviorTest(media: { reduced?: boolean; finePointer?: boolean } = {}) {
  vi.useFakeTimers({
    toFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
      'Date',
    ],
  });
  const mm = stubMatchMedia(media);
  const listeners = trackListeners();
  return {
    mm,
    listeners,
    teardown() {
      listeners.restore();
      vi.useRealTimers();
      vi.unstubAllGlobals();
      document.body.innerHTML = '';
    },
  };
}

export function el<K extends keyof HTMLElementTagNameMap = 'div'>(
  html = '<div></div>',
  rect = { left: 0, top: 0, width: 100, height: 40 },
): HTMLElementTagNameMap[K] {
  document.body.innerHTML = html;
  const node = document.body.firstElementChild as HTMLElementTagNameMap[K];
  node.getBoundingClientRect = () =>
    ({
      ...rect,
      right: rect.left + rect.width,
      bottom: rect.top + rect.height,
      x: rect.left,
      y: rect.top,
      toJSON: () => ({}),
    }) as DOMRect;
  return node;
}

export function pointer(type: string, init: PointerEventInit = {}): Event {
  const Ctor = typeof PointerEvent === 'function' ? PointerEvent : MouseEvent;
  return new Ctor(type, { bubbles: true, button: 0, ...init });
}
