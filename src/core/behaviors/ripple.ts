/**
 * ripple: an ink circle expands from the pointer on press (mouse, pen and touch).
 * No-op under reduced motion or when disabled. Visuals live in `behaviors.css` (`.fx-ripple`);
 * the host gets `data-fx-ripple` so it is positioned and clips the ink.
 */
import { durMs } from '@design/generated/tokens';
import { prefersReducedMotion } from '../motion/reducedMotion';
import { isDisabled } from './opts';
import type { Cleanup } from './types';

export const name = 'ripple';
export const HOST_ATTR = 'data-fx-ripple';
export const INK_CLASS = 'fx-ripple';

export function attach(el: HTMLElement): Cleanup {
  el.setAttribute(HOST_ATTR, '');
  const inks = new Map<HTMLElement, ReturnType<typeof setTimeout>>();

  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 || prefersReducedMotion() || isDisabled(el)) return;
    const r = el.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2;
    const ink = document.createElement('span');
    ink.className = INK_CLASS;
    ink.setAttribute('aria-hidden', 'true');
    ink.style.width = ink.style.height = `${size}px`;
    ink.style.left = `${e.clientX - r.left - size / 2}px`;
    ink.style.top = `${e.clientY - r.top - size / 2}px`;
    el.appendChild(ink);
    inks.set(
      ink,
      setTimeout(() => {
        ink.remove();
        inks.delete(ink);
      }, durMs.slow + durMs.instant),
    );
  };

  el.addEventListener('pointerdown', onDown);
  return () => {
    el.removeEventListener('pointerdown', onDown);
    inks.forEach((timer, ink) => {
      clearTimeout(timer);
      ink.remove();
    });
    inks.clear();
    el.removeAttribute(HOST_ATTR);
  };
}
