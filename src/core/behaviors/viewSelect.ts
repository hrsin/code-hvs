/**
 * viewSelect (ADR-113): a `<select data-view-select>` inside the element shows the panel whose
 * `data-view-panel` is its value and hides the others (`hidden`; the page's CSS decides whether a
 * hidden panel keeps its room). The choice goes into the address and into the page's own links
 * (`[data-keep-view]`, `[data-mode-root]`) under the select's `name`, so it lasts when they are
 * followed. Without JS the select is in a form that asks the server for the same view.
 */
import { noop, type Cleanup } from './types';

export const name = 'viewSelect';

/** `?range=30d&visits=5w` with `key` set to `value`; the default value leaves it out. */
export function withParam(search: string, key: string, value: string, fallback: string): string {
  const q = new URLSearchParams(search);
  if (value === fallback) q.delete(key);
  else q.set(key, value);
  const s = q.toString();
  return s ? `?${s}` : '?';
}

export function attach(root: HTMLElement): Cleanup {
  const select = root.querySelector<HTMLSelectElement>('select[data-view-select]');
  if (!select) return noop;
  const fallback = select.options[0]?.value ?? '';

  const keep = () => {
    const links = document.querySelectorAll<HTMLAnchorElement>(
      '[data-keep-view] a[href^="?"], [data-mode-root] a[href^="?"]',
    );
    for (const a of links) {
      const [query = '', hash] = (a.getAttribute('href') ?? '').split('#');
      const next = withParam(query, select.name, select.value, fallback);
      a.setAttribute('href', next + (hash ? `#${hash}` : ''));
    }
  };
  const show = () => {
    for (const p of root.querySelectorAll<HTMLElement>('[data-view-panel]'))
      p.hidden = p.dataset.viewPanel !== select.value;
  };
  const onChange = () => {
    show();
    keep();
    const url = new URL(location.href);
    url.search = withParam(url.search, select.name, select.value, fallback);
    history.replaceState(history.state, '', url);
  };

  // The browser may have put an earlier choice back into the select (reload, Back).
  show();
  if (select.value !== fallback) keep();
  select.addEventListener('change', onChange);
  return () => select.removeEventListener('change', onChange);
}
