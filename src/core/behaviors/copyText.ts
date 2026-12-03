/**
 * copyText: a button that copies text to the clipboard (e.g. the contact email). On success it
 * shows an announced toast and flashes `data-state="success"`. When the Clipboard API is missing
 * or refused (insecure context, permissions, old browsers), it selects the source text instead and
 * says so, so the user can copy it by hand. `aria-busy` is set while the write is pending.
 * Opts: source (selector of the element whose text is copied and selected; required),
 * done (toast on success), fallback (toast when the text was selected instead).
 * Not motion; the success flash is CSS and follows reduced motion there.
 */
import { durMs } from '@design/generated/tokens';
import { showToast } from '@core/ui/toast';
import { str } from './opts';
import { noop, type Cleanup } from './types';

export const name = 'copyText';
export const STATE_ATTR = 'data-state';
/** How long the success state shows on the button. */
const FLASH_MS = durMs.slow * 4;

export interface CopyTextOpts {
  source: string;
  done: string;
  fallback: string;
}

/** Select an element's text so the user can copy it (Ctrl/Cmd+C, or the touch menu). */
export function selectText(node: Element): boolean {
  const sel = window.getSelection();
  if (!sel) return false;
  const range = document.createRange();
  range.selectNodeContents(node);
  sel.removeAllRanges();
  sel.addRange(range);
  return true;
}

async function write(text: string): Promise<boolean> {
  try {
    if (!navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false; // refused or blocked: fall back to selecting
  }
}

export function attach(el: HTMLElement, opts: Partial<CopyTextOpts> = {}): Cleanup {
  const sourceSel = str(opts.source, '');
  if (!sourceSel) return noop;
  const done = str(opts.done, 'Copied to clipboard');
  const fallback = str(opts.fallback, 'Selected: press Ctrl+C (⌘C) to copy');
  let timer: ReturnType<typeof setTimeout> | undefined;
  let alive = true;

  const onClick = async () => {
    const source = document.querySelector(sourceSel);
    const text = source?.textContent?.trim();
    if (!source || !text || el.getAttribute('aria-busy') === 'true') return;
    el.setAttribute('aria-busy', 'true');
    const ok = await write(text);
    if (!alive) return;
    el.removeAttribute('aria-busy');
    clearTimeout(timer);
    if (ok) {
      el.setAttribute(STATE_ATTR, 'success');
      timer = setTimeout(() => el.removeAttribute(STATE_ATTR), FLASH_MS);
      showToast(done, { tone: 'success' });
    } else {
      selectText(source);
      showToast(fallback, { tone: 'info' });
    }
  };

  el.addEventListener('click', onClick);
  return () => {
    alive = false;
    clearTimeout(timer);
    el.removeEventListener('click', onClick);
    el.removeAttribute('aria-busy');
    el.removeAttribute(STATE_ATTR);
  };
}
