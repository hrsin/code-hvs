/**
 * Toast queue (framework-agnostic). `showToast('Saved')` renders into the page's
 * `[data-toast-region]` (Toast component): a polite live region, so screen readers announce
 * each message; `tone: 'danger'` items use role="alert" (assertive). At most `max` toasts show;
 * each auto-dismisses after `timeout` ms, paused while hovered or focused, and has a dismiss button.
 */
import { durMs } from '@design/generated/tokens';
import { prefersReducedMotion } from '../motion/reducedMotion';

export type ToastTone = 'info' | 'success' | 'danger' | 'amber';

export interface ToastOptions {
  tone?: ToastTone;
  /** ms before auto-dismiss; 0 keeps it until dismissed. Default 5000. */
  timeout?: number;
}

export const TOAST_REGION_SELECTOR = '[data-toast-region]';
const MAX_VISIBLE = 3;
const DEFAULT_TIMEOUT = 5000;

interface Entry {
  el: HTMLElement;
  timer?: ReturnType<typeof setTimeout>;
  remaining: number;
  started: number;
}

const live = new Map<HTMLElement, Entry>();

function region(): HTMLElement | null {
  return document.querySelector<HTMLElement>(TOAST_REGION_SELECTOR);
}

export function dismissToast(el: HTMLElement): void {
  const entry = live.get(el);
  if (!entry) return;
  clearTimeout(entry.timer);
  live.delete(el);
  el.setAttribute('data-leaving', '');
  const ms = prefersReducedMotion() ? 0 : durMs.base;
  setTimeout(() => el.remove(), ms);
}

function arm(entry: Entry) {
  if (entry.remaining <= 0) return;
  entry.started = performance.now();
  entry.timer = setTimeout(() => dismissToast(entry.el), entry.remaining);
}

function pause(entry: Entry) {
  if (!entry.timer) return;
  clearTimeout(entry.timer);
  entry.timer = undefined;
  entry.remaining -= performance.now() - entry.started;
}

/** Show a toast. Returns its element (or null when the page has no toast region). */
export function showToast(message: string, opts: ToastOptions = {}): HTMLElement | null {
  const host = region();
  if (!host) return null;
  const list = host.querySelector('ol') ?? host;
  const tone = opts.tone ?? 'info';

  const el = document.createElement('li');
  el.className = 'toast';
  el.dataset.tone = tone;
  if (tone === 'danger') el.setAttribute('role', 'alert');
  const text = document.createElement('p');
  text.className = 'toast__msg';
  text.textContent = message;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'toast__close';
  close.setAttribute('aria-label', 'Dismiss notification');
  close.innerHTML = '<svg aria-hidden="true" focusable="false"><use href="#i-x"></use></svg>';
  close.addEventListener('click', () => dismissToast(el));
  el.append(text, close);

  const entry: Entry = {
    el,
    remaining: opts.timeout ?? DEFAULT_TIMEOUT,
    started: 0,
  };
  el.addEventListener('pointerenter', () => pause(entry));
  el.addEventListener('pointerleave', () => arm(entry));
  el.addEventListener('focusin', () => pause(entry));
  el.addEventListener('focusout', (e) => {
    if (!el.contains(e.relatedTarget as Node | null)) arm(entry);
  });

  list.append(el);
  live.set(el, entry);
  arm(entry);

  // Oldest beyond the cap leave first.
  const visible = [...live.keys()].filter((n) => host.contains(n));
  visible.slice(0, Math.max(0, visible.length - MAX_VISIBLE)).forEach(dismissToast);
  return el;
}

/** Test helper. */
export function clearToasts(): void {
  live.forEach((e) => clearTimeout(e.timer));
  live.clear();
}
