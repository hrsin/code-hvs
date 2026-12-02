/**
 * cursorLabel: while hovered, ask the custom cursor (phase 04, Brief §8.4) to show a label such as
 * "OPEN" or "DRAG". Decoupled through a document event, so the cursor can be absent or ported.
 * Fine pointers only; off under reduced motion (the custom cursor is hidden then).
 * Opts: label (default: `data-cursor-label`, then `aria-label`).
 */
import { prefersReducedMotion } from '../motion/reducedMotion';
import { hasFinePointer } from '../utils/media';
import { str } from './opts';
import { noop, type Cleanup } from './types';

export const name = 'cursorLabel';
export const CURSOR_LABEL_EVENT = 'hvs:cursor-label';

export interface CursorLabelDetail {
  label: string | null;
  target: HTMLElement;
}

export interface CursorLabelOpts {
  label: string;
}

function emit(detail: CursorLabelDetail) {
  document.dispatchEvent(new CustomEvent<CursorLabelDetail>(CURSOR_LABEL_EVENT, { detail }));
}

export function attach(el: HTMLElement, opts: Partial<CursorLabelOpts> = {}): Cleanup {
  if (!hasFinePointer() || prefersReducedMotion()) return noop;
  const label = str(opts.label, el.dataset.cursorLabel ?? el.getAttribute('aria-label') ?? '');
  if (!label) return noop;
  let active = false;
  const enter = () => {
    active = true;
    emit({ label, target: el });
  };
  const leave = () => {
    if (!active) return;
    active = false;
    emit({ label: null, target: el });
  };
  el.addEventListener('pointerenter', enter);
  el.addEventListener('pointerleave', leave);
  return () => {
    el.removeEventListener('pointerenter', enter);
    el.removeEventListener('pointerleave', leave);
    leave();
  };
}
