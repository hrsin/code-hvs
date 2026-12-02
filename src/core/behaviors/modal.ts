/**
 * modal: controller for a `<dialog>` (Modal component). Opens from any `[data-modal-open="<id>"]`
 * (delegated, so triggers can live anywhere), closes on `[data-modal-close]`, Escape and backdrop
 * click, traps Tab inside, makes the background inert, locks page scroll and returns focus to the
 * trigger. Uses native `showModal()` when available, with a manual inert/trap fallback.
 */
import type { Cleanup } from './types';
import { noop } from './types';

export const name = 'modal';
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (n) => !n.closest('[inert]') && !n.hasAttribute('hidden'),
  );
}

export function attach(el: HTMLElement): Cleanup {
  if (!(el instanceof HTMLDialogElement) || !el.id) return noop;
  const dialog = el;
  let returnTo: HTMLElement | null = null;
  let inerted: HTMLElement[] = [];
  let opened = false;

  const isOpen = () => dialog.open;

  const open = (from: HTMLElement | null) => {
    if (isOpen()) return;
    opened = true;
    returnTo = from;
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    // Explicit inert as well: covers the fallback path and older engines' partial dialog support.
    // Every sibling along the dialog's ancestor chain, so it works wherever the dialog is nested.
    inerted = [];
    for (let node: HTMLElement = dialog; node.parentElement; node = node.parentElement) {
      for (const sib of node.parentElement.children) {
        if (sib !== node && sib instanceof HTMLElement && !sib.inert) inerted.push(sib);
      }
      if (node.parentElement === document.body) break;
    }
    inerted.forEach((n) => (n.inert = true));
    document.documentElement.setAttribute('data-modal-open', '');
    (dialog.querySelector<HTMLElement>('[autofocus]') ?? focusables(dialog)[0] ?? dialog).focus();
  };

  // Every close path (native close event, fallback, cleanup) ends here; idempotent.
  const onClose = () => {
    if (!opened) return;
    opened = false;
    inerted.forEach((n) => (n.inert = false));
    inerted = [];
    document.documentElement.removeAttribute('data-modal-open');
    returnTo?.focus();
    returnTo = null;
  };

  const close = () => {
    if (!isOpen()) return onClose();
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
    onClose(); // the native 'close' event is async; restore the page now
  };

  const onDocClick = (e: MouseEvent) => {
    const t = e.target instanceof Element ? e.target : null;
    const opener = t?.closest<HTMLElement>('[data-modal-open]');
    if (opener && opener.getAttribute('data-modal-open') !== dialog.id) return;
    if (opener) {
      e.preventDefault();
      open(opener);
    }
  };

  const onDialogClick = (e: MouseEvent) => {
    const t = e.target instanceof Element ? e.target : null;
    if (t?.closest('[data-modal-close]') || t === dialog) close(); // t === dialog: backdrop
  };

  const onKey = (e: KeyboardEvent) => {
    if (!isOpen()) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = focusables(dialog);
    if (!items.length) {
      e.preventDefault();
      return;
    }
    const first = items[0]!;
    const last = items[items.length - 1]!;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  document.addEventListener('click', onDocClick);
  dialog.addEventListener('click', onDialogClick);
  dialog.addEventListener('keydown', onKey);
  dialog.addEventListener('close', onClose);
  return () => {
    document.removeEventListener('click', onDocClick);
    dialog.removeEventListener('click', onDialogClick);
    dialog.removeEventListener('keydown', onKey);
    dialog.removeEventListener('close', onClose);
    close();
  };
}
