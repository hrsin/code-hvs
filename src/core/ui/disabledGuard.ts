/**
 * Components mark unavailable controls with `aria-disabled="true"` (and `aria-busy` while
 * loading) instead of `disabled`, so they stay focusable and discoverable by screen readers.
 * This one capture-phase listener makes them inert: no click, no form submit, no navigation.
 */
import type { Cleanup } from '../behaviors/types';

const INERT = '[aria-disabled="true"], [aria-busy="true"]';

function block(e: Event) {
  const target = e.target instanceof Element ? e.target.closest(INERT) : null;
  if (!target) return;
  if (e instanceof KeyboardEvent && e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  e.stopImmediatePropagation();
}

export function installDisabledGuard(root: Document = document): Cleanup {
  root.addEventListener('click', block, true);
  root.addEventListener('keydown', block, true);
  return () => {
    root.removeEventListener('click', block, true);
    root.removeEventListener('keydown', block, true);
  };
}
