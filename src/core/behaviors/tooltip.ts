/**
 * tooltip: shows the wrapper's `[role="tooltip"]` while its trigger is hovered or focused.
 * WCAG 1.4.13: the tip is hoverable (it lives inside the wrapper), persists while hovered or
 * focused, and Escape dismisses it without moving focus. The trigger (first focusable child, or
 * `[data-tooltip-trigger]`) gets `aria-describedby`. State: `data-open` on the wrapper.
 */
import type { Cleanup } from './types';
import { noop } from './types';

export const name = 'tooltip';
const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';
let uid = 0;

export function attach(el: HTMLElement): Cleanup {
  const tip = el.querySelector<HTMLElement>('[role="tooltip"]');
  const trigger =
    el.querySelector<HTMLElement>('[data-tooltip-trigger]') ??
    el.querySelector<HTMLElement>(FOCUSABLE);
  if (!tip || !trigger) return noop;
  if (!tip.id) tip.id = `tt-${++uid}`;
  const prevDescribed = trigger.getAttribute('aria-describedby');
  trigger.setAttribute('aria-describedby', [prevDescribed, tip.id].filter(Boolean).join(' '));

  const open = () => el.setAttribute('data-open', '');
  const close = () => el.removeAttribute('data-open');
  const onFocusOut = (e: FocusEvent) => {
    if (!el.contains(e.relatedTarget as Node | null)) close();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && el.hasAttribute('data-open')) {
      close();
      e.stopPropagation();
    }
  };

  el.addEventListener('pointerenter', open);
  el.addEventListener('pointerleave', close);
  el.addEventListener('focusin', open);
  el.addEventListener('focusout', onFocusOut);
  el.addEventListener('keydown', onKey);
  return () => {
    el.removeEventListener('pointerenter', open);
    el.removeEventListener('pointerleave', close);
    el.removeEventListener('focusin', open);
    el.removeEventListener('focusout', onFocusOut);
    el.removeEventListener('keydown', onKey);
    close();
    if (prevDescribed) trigger.setAttribute('aria-describedby', prevDescribed);
    else trigger.removeAttribute('aria-describedby');
  };
}
