/**
 * Custom cursor (Brief §8.4): a dot that tracks the pointer exactly and a ring that follows with
 * lerp. Runs only for a fine, hovering pointer without reduced motion; otherwise (and whenever
 * disabled) the system cursor is untouched. One rAF loop, which sleeps once the ring settles.
 *
 * States (`data-state` on the root): default · link (grow over interactive elements) · label
 * (`cursorLabel` behavior text) · target (3D props, phase 06) · hidden (over text inputs, or
 * when the pointer leaves the window).
 * Root hooks: `[data-cursor-ring]`, `[data-cursor-dot]`, `[data-cursor-label]`.
 */
import { CURSOR_LABEL_EVENT, type CursorLabelDetail } from '../behaviors/cursorLabel';
import type { Cleanup } from '../behaviors/types';
import { onReducedMotionChange, prefersReducedMotion } from '../motion/reducedMotion';
import { FINE_POINTER_QUERY, hasFinePointer } from '../utils/media';
import { cancelFrame, requestFrame } from '../utils/raf';

export type CursorState = 'default' | 'link' | 'label' | 'target' | 'hidden';

/** Dispatch `{ active }` to switch the crosshair state for 3D props (phase 06). */
export const CURSOR_TARGET_EVENT = 'hvs:cursor-target';
/** <html> class while the custom cursor is active; CSS hides the system cursor under it. */
export const CURSOR_ACTIVE_CLASS = 'has-cursor';

const INTERACTIVE =
  'a[href], button, [role="button"], [role="link"], label, summary, [data-cursor="pointer"]';
const TEXT_INPUT =
  'input:not([type="button"], [type="submit"], [type="reset"], [type="checkbox"], [type="radio"], [type="range"]), textarea, select, [contenteditable=""], [contenteditable="true"]';

/** Ring easing per frame (0–1). Higher follows tighter. */
export const RING_LERP = 0.2;

export function cursorStateFor(target: Element | null): CursorState {
  if (!target) return 'default';
  if (target.closest(TEXT_INPUT)) return 'hidden';
  if (target.closest(INTERACTIVE)) return 'link';
  return 'default';
}

export function shouldUseCustomCursor(): boolean {
  return hasFinePointer() && !prefersReducedMotion();
}

export interface CursorController {
  readonly enabled: boolean;
  destroy(): void;
}

/** Attach to a cursor root; enables/disables itself as pointer and motion preferences change. */
export function createCursor(root: HTMLElement): CursorController {
  const ring = root.querySelector<HTMLElement>('[data-cursor-ring]');
  const dot = root.querySelector<HTMLElement>('[data-cursor-dot]');
  const labelEl = root.querySelector<HTMLElement>('[data-cursor-label]');
  let active: Cleanup | null = null;

  const enable = (): Cleanup => {
    const html = document.documentElement;
    let x = -100;
    let y = -100;
    let rx = x;
    let ry = y;
    let frame = 0;
    let hover: CursorState = 'default';
    let label: string | null = null;
    let target = false;

    const render = () => {
      const state: CursorState =
        hover === 'hidden' ? 'hidden' : target ? 'target' : label ? 'label' : hover;
      root.dataset.state = state;
      if (labelEl) labelEl.textContent = state === 'label' ? label : '';
    };
    const tick = () => {
      frame = 0;
      rx += (x - rx) * RING_LERP;
      ry += (y - ry) * RING_LERP;
      if (Math.abs(x - rx) < 0.1 && Math.abs(y - ry) < 0.1) {
        rx = x;
        ry = y;
      } else {
        frame = requestFrame(tick);
      }
      if (ring) ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
    };
    const wake = () => {
      if (!frame) frame = requestFrame(tick);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      x = e.clientX;
      y = e.clientY;
      if (dot) dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if (root.dataset.visible !== 'true') {
        // First move after entering: jump, don't glide in from the corner.
        rx = x;
        ry = y;
        root.dataset.visible = 'true';
      }
      wake();
    };
    const onOver = (e: Event) => {
      hover = cursorStateFor(e.target instanceof Element ? e.target : null);
      render();
    };
    const onLeave = () => (root.dataset.visible = 'false');
    const onLabel = (e: Event) => {
      label = (e as CustomEvent<CursorLabelDetail>).detail?.label ?? null;
      render();
    };
    const onTarget = (e: Event) => {
      target = Boolean((e as CustomEvent<{ active: boolean }>).detail?.active);
      render();
    };

    html.classList.add(CURSOR_ACTIVE_CLASS);
    root.dataset.visible = 'false';
    render();
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerover', onOver, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    document.addEventListener(CURSOR_LABEL_EVENT, onLabel);
    document.addEventListener(CURSOR_TARGET_EVENT, onTarget);

    return () => {
      if (frame) cancelFrame(frame);
      html.classList.remove(CURSOR_ACTIVE_CLASS);
      root.dataset.visible = 'false';
      root.dataset.state = 'default';
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerover', onOver);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      document.removeEventListener(CURSOR_LABEL_EVENT, onLabel);
      document.removeEventListener(CURSOR_TARGET_EVENT, onTarget);
    };
  };

  const sync = () => {
    const want = shouldUseCustomCursor();
    if (want && !active) active = enable();
    else if (!want && active) {
      active();
      active = null;
    }
  };

  const stopMotion = onReducedMotionChange(sync, { immediate: false });
  const pointerQuery =
    typeof window.matchMedia === 'function' ? window.matchMedia(FINE_POINTER_QUERY) : null;
  pointerQuery?.addEventListener('change', sync);
  sync();

  return {
    get enabled() {
      return active !== null;
    },
    destroy: () => {
      stopMotion();
      pointerQuery?.removeEventListener('change', sync);
      active?.();
      active = null;
    },
  };
}
