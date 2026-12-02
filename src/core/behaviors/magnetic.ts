/**
 * magnetic: the element drifts toward the cursor while hovered, then springs back.
 * Fine pointers only; no-op under reduced motion or when disabled. Uses the CSS `translate`
 * property so it composes with component `transform`/`scale` (lift, press).
 * Opts: strength 0–1 (default 0.3), max px (default 12).
 */
import { durMs, tokens } from '@design/generated/tokens';
import { prefersReducedMotion } from '../motion/reducedMotion';
import { hasFinePointer } from '../utils/media';
import { clamp } from '../utils/math';
import { cancelFrame, requestFrame } from '../utils/raf';
import { isDisabled, num } from './opts';
import { noop, type Cleanup } from './types';

export const name = 'magnetic';

export interface MagneticOpts {
  strength: number;
  max: number;
}

export function attach(el: HTMLElement, opts: Partial<MagneticOpts> = {}): Cleanup {
  if (!hasFinePointer()) return noop;
  const strength = num(opts.strength, 0.3, 0, 1);
  const max = num(opts.max, 12, 0, 64);
  let frame = 0;
  let x = 0;
  let y = 0;

  const apply = () => {
    frame = 0;
    el.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
  };

  const onMove = (e: PointerEvent) => {
    if (prefersReducedMotion() || isDisabled(el)) return;
    const r = el.getBoundingClientRect();
    x = clamp((e.clientX - (r.left + r.width / 2)) * strength, -max, max);
    y = clamp((e.clientY - (r.top + r.height / 2)) * strength, -max, max);
    if (!frame) frame = requestFrame(apply);
  };

  const onLeave = () => {
    cancelFrame(frame);
    frame = 0;
    const from = el.style.translate;
    el.style.translate = '';
    if (from && !prefersReducedMotion() && typeof el.animate === 'function') {
      el.animate([{ translate: from }, { translate: '0px 0px' }], {
        duration: durMs.base,
        easing: tokens.ease.out,
      });
    }
  };

  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerleave', onLeave);
  return () => {
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerleave', onLeave);
    cancelFrame(frame);
    el.style.translate = '';
  };
}
