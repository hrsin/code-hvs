/**
 * tilt: 3D card tilt toward the pointer. Sets `--tilt-x/--tilt-y` (deg) and `--glare-x/--glare-y`
 * (%) on the element; `behaviors.css` (`[data-fx-tilt]`) turns them into a transform, and a
 * component may use the glare vars for a highlight. Fine pointers only; off under reduced motion.
 * Opts: max deg (default 8).
 */
import { prefersReducedMotion } from '../motion/reducedMotion';
import { hasFinePointer } from '../utils/media';
import { clamp } from '../utils/math';
import { cancelFrame, requestFrame } from '../utils/raf';
import { num } from './opts';
import { noop, type Cleanup } from './types';

export const name = 'tilt';
export const HOST_ATTR = 'data-fx-tilt';
const PROPS = ['--tilt-x', '--tilt-y', '--glare-x', '--glare-y'] as const;

export interface TiltOpts {
  max: number;
}

export function attach(el: HTMLElement, opts: Partial<TiltOpts> = {}): Cleanup {
  if (!hasFinePointer() || prefersReducedMotion()) return noop;
  const max = num(opts.max, 8, 0, 30);
  let frame = 0;
  let px = 0.5;
  let py = 0.5;
  el.setAttribute(HOST_ATTR, '');

  const apply = () => {
    frame = 0;
    // Pointer at the top tips the top edge away (positive rotateX); right edge away on the right.
    el.style.setProperty('--tilt-x', `${((0.5 - py) * 2 * max).toFixed(2)}deg`);
    el.style.setProperty('--tilt-y', `${((px - 0.5) * 2 * max).toFixed(2)}deg`);
    el.style.setProperty('--glare-x', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--glare-y', `${(py * 100).toFixed(1)}%`);
  };
  const reset = () => {
    cancelFrame(frame);
    frame = 0;
    PROPS.forEach((p) => el.style.removeProperty(p));
  };

  const onMove = (e: PointerEvent) => {
    if (prefersReducedMotion()) return reset();
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    px = clamp((e.clientX - r.left) / r.width, 0, 1);
    py = clamp((e.clientY - r.top) / r.height, 0, 1);
    if (!frame) frame = requestFrame(apply);
  };

  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerleave', reset);
  return () => {
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerleave', reset);
    reset();
    el.removeAttribute(HOST_ATTR);
  };
}
