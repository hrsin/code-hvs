/**
 * Full-screen mobile menu controller (Brief §3): toggle with aria-expanded, Tab trapped between
 * the toggle and the panel, Escape closes and returns focus to the toggle, the rest of the page is
 * inert and page scroll is locked (no layout shift: see scrollLock). Visuals are CSS driven by
 * `data-menu-open` on `root`.
 */
import { focusables } from '../behaviors/modal';
import type { Cleanup } from '../behaviors/types';
import { lockScroll } from '../utils/scrollLock';

export interface MenuController {
  isOpen(): boolean;
  open(): void;
  close(opts?: { restoreFocus?: boolean }): void;
  toggle(): void;
  destroy(): void;
}

export interface MenuOpts {
  /** element carrying `data-menu-open` (the header) */
  root: HTMLElement;
  toggle: HTMLButtonElement;
  panel: HTMLElement;
  labels?: { open: string; close: string };
  onChange?: (open: boolean) => void;
}

export function createMenu({
  root,
  toggle,
  panel,
  labels = { open: 'Open menu', close: 'Close menu' },
  onChange,
}: MenuOpts): MenuController {
  let opened = false;
  let release: Cleanup | null = null;
  let inerted: HTMLElement[] = [];

  const setInert = (on: boolean) => {
    if (on) {
      inerted = [...document.body.children].filter(
        (n): n is HTMLElement => n instanceof HTMLElement && n !== root && !n.inert,
      );
      inerted.forEach((n) => (n.inert = true));
    } else {
      inerted.forEach((n) => (n.inert = false));
      inerted = [];
    }
  };

  const open = () => {
    if (opened) return;
    opened = true;
    root.dataset.menuOpen = 'true';
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', labels.close);
    panel.inert = false;
    release = lockScroll();
    setInert(true);
    focusables(panel)[0]?.focus();
    onChange?.(true);
  };

  const close = ({ restoreFocus = true }: { restoreFocus?: boolean } = {}) => {
    if (!opened) return;
    opened = false;
    root.dataset.menuOpen = 'false';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', labels.open);
    panel.inert = true;
    setInert(false);
    release?.();
    release = null;
    if (restoreFocus) toggle.focus();
    onChange?.(false);
  };

  const onToggle = () => (opened ? close() : open());

  const onKey = (e: KeyboardEvent) => {
    if (!opened) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = [toggle, ...focusables(panel)];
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

  // Any link in the panel navigates; close without stealing focus from the route change.
  const onPanelClick = (e: MouseEvent) => {
    if (e.target instanceof Element && e.target.closest('a[href]')) close({ restoreFocus: false });
  };

  toggle.addEventListener('click', onToggle);
  document.addEventListener('keydown', onKey);
  panel.addEventListener('click', onPanelClick);
  panel.inert = true;

  return {
    isOpen: () => opened,
    open,
    close,
    toggle: onToggle,
    destroy: () => {
      close({ restoreFocus: false });
      toggle.removeEventListener('click', onToggle);
      document.removeEventListener('keydown', onKey);
      panel.removeEventListener('click', onPanelClick);
    },
  };
}
