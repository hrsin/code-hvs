/**
 * reorder (ADR-080): drag a card by its grip (`[data-reorder-handle]`) onto another card's place
 * and the others shift to make room, animated (FLIP). Items are the element's children with
 * `data-id`. Arrow keys on a grip move its card one place; Escape while dragging puts it back.
 * The order is saved in a cookie (`lab_layout_<panel>`, opts.panel) so the server renders it next
 * time. A `[data-reorder-reset]` button anywhere on the page restores `data-default-order`.
 * A polite live region (`[data-reorder-status]`) says where a card went. Reduced motion: no
 * animation, same result. Opts: panel (cookie key, required).
 */
import { durMs } from '@design/generated/tokens';
import { prefersReducedMotion } from '../motion/reducedMotion';
import { requestFrame } from '../utils/raf';
import { layoutCookie, moveItem, parseOrder } from './reorderOrder';
import { noop, type Cleanup } from './types';

export const name = 'reorder';
export { applyOrder, moveItem } from './reorderOrder';

export interface ReorderOpts {
  panel: string;
}

const YEAR = 365 * 86_400;
const EASE = 'cubic-bezier(.2,.8,.2,1)';

export function attach(root: HTMLElement, opts: Partial<ReorderOpts> = {}): Cleanup {
  const panel = typeof opts.panel === 'string' ? opts.panel : '';
  if (!panel) return noop;
  const cookie = layoutCookie(panel);
  const items = () =>
    [...root.children].filter((c): c is HTMLElement => !!(c as HTMLElement).dataset?.id);
  const label = (el: HTMLElement) => el.dataset.label ?? el.dataset.id ?? '';
  const status = (text: string) => {
    const s = document.querySelector('[data-reorder-status]');
    if (s) s.textContent = text;
  };
  const save = () => {
    const ids = items()
      .map((i) => i.dataset.id)
      .join(',');
    document.cookie = `${cookie}=${encodeURIComponent(ids)}; Path=/lab; Max-Age=${YEAR}; SameSite=Lax`;
  };

  const timers = new Set<ReturnType<typeof setTimeout>>();
  /** Slides `el` home, then hands its transition back to the stylesheet (the side swap uses it). */
  const glide = (el: HTMLElement) => {
    el.style.transition = `transform ${durMs.base}ms ${EASE}`;
    requestFrame(() => (el.style.transform = ''));
    const t = setTimeout(() => {
      timers.delete(t);
      if (!el.classList.contains('is-dragging')) el.style.transition = '';
    }, durMs.base + 50);
    timers.add(t);
  };
  /** Runs `change`, then slides every card from where it was to where it is now. */
  const flip = (change: () => void, skip?: HTMLElement) => {
    const before = new Map(items().map((el) => [el, el.getBoundingClientRect()]));
    change();
    if (prefersReducedMotion()) return;
    for (const el of items()) {
      const a = before.get(el);
      if (!a || el === skip) continue;
      const b = el.getBoundingClientRect();
      const dx = a.left - b.left;
      const dy = a.top - b.top;
      if (!dx && !dy) continue;
      el.style.transition = 'none';
      el.style.transform = `translate(${dx}px, ${dy}px)`;
      void el.offsetWidth;
      glide(el);
    }
  };
  const place = (el: HTMLElement, to: number) => {
    const list = items();
    const from = list.indexOf(el);
    if (from === to || to < 0 || to >= list.length) return false;
    const next = moveItem(list, from, to);
    flip(() => next.forEach((n) => root.appendChild(n)), el);
    return true;
  };

  let drag: {
    el: HTMLElement;
    id: number;
    x: number;
    y: number;
    origin: DOMRect;
    start: string[];
  } | null = null;

  const follow = (x: number, y: number) => {
    if (!drag) return;
    const r = drag.el.getBoundingClientRect();
    // Where the card would sit untranslated, so a reflow under it keeps it under the pointer.
    const baseLeft = r.left - (Number(drag.el.dataset.dx) || 0);
    const baseTop = r.top - (Number(drag.el.dataset.dy) || 0);
    const dx = x - drag.x + drag.origin.left - baseLeft;
    const dy = y - drag.y + drag.origin.top - baseTop;
    drag.el.dataset.dx = String(dx);
    drag.el.dataset.dy = String(dy);
    drag.el.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  const targetAt = (x: number, y: number) =>
    items().find((el) => {
      if (el === drag?.el) return false;
      const r = el.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    });

  const onDown = (e: PointerEvent) => {
    const handle = (e.target as Element | null)?.closest<HTMLElement>('[data-reorder-handle]');
    const el = handle?.closest<HTMLElement>('[data-id]');
    if (!handle || !el || el.parentElement !== root || e.button !== 0) return;
    e.preventDefault();
    try {
      handle.setPointerCapture(e.pointerId);
    } catch {
      // A pointer the browser no longer tracks: the root's own listeners still follow it.
    }
    drag = {
      el,
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      origin: el.getBoundingClientRect(),
      start: items().map((i) => i.dataset.id ?? ''),
    };
    el.style.transition = 'none';
    el.classList.add('is-dragging');
    root.classList.add('is-sorting');
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const over = targetAt(e.clientX, e.clientY);
    if (over) place(drag.el, items().indexOf(over));
    follow(e.clientX, e.clientY);
  };
  const settle = (el: HTMLElement) => {
    el.classList.remove('is-dragging');
    root.classList.remove('is-sorting');
    delete el.dataset.dx;
    delete el.dataset.dy;
    if (prefersReducedMotion()) {
      el.style.transform = '';
      el.style.transition = '';
      return;
    }
    glide(el);
  };
  const onUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { el, start } = drag;
    drag = null;
    settle(el);
    const now = items().map((i) => i.dataset.id ?? '');
    if (now.join() !== start.join()) {
      save();
      status(
        `${label(el)} moved to place ${now.indexOf(el.dataset.id ?? '') + 1} of ${now.length}`,
      );
    }
  };
  const cancel = () => {
    if (!drag) return;
    const { el, start } = drag;
    drag = null;
    flip(() => {
      const byId = new Map(items().map((i) => [i.dataset.id, i]));
      start.forEach((id) => {
        const n = byId.get(id);
        if (n) root.appendChild(n);
      });
    }, el);
    settle(el);
    status(`${label(el)} put back`);
  };

  const onKey = (e: KeyboardEvent) => {
    const handle = (e.target as Element | null)?.closest<HTMLElement>('[data-reorder-handle]');
    if (e.key === 'Escape' && drag) return cancel();
    if (!handle) return;
    const el = handle.closest<HTMLElement>('[data-id]');
    if (!el || el.parentElement !== root) return;
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const list = items();
    if (!place(el, list.indexOf(el) + step)) return;
    handle.focus();
    save();
    status(`${label(el)} moved to place ${items().indexOf(el) + 1} of ${list.length}`);
  };

  const onReset = (e: Event) => {
    if (!(e.target as Element | null)?.closest('[data-reorder-reset]')) return;
    const defaults = parseOrder(root.dataset.defaultOrder);
    const byId = new Map(items().map((i) => [i.dataset.id, i]));
    flip(() =>
      defaults.forEach((id) => {
        const n = byId.get(id);
        if (n) root.appendChild(n);
      }),
    );
    document.cookie = `${cookie}=; Path=/lab; Max-Age=0; SameSite=Lax`;
    if (!root.hidden) status('Layout reset');
  };

  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', cancel);
  root.addEventListener('keydown', onKey);
  document.addEventListener('click', onReset);
  return () => {
    root.removeEventListener('pointerdown', onDown);
    root.removeEventListener('pointermove', onMove);
    root.removeEventListener('pointerup', onUp);
    root.removeEventListener('pointercancel', cancel);
    root.removeEventListener('keydown', onKey);
    document.removeEventListener('click', onReset);
    if (drag) settle(drag.el);
    drag = null;
    timers.forEach(clearTimeout);
    timers.clear();
  };
}
