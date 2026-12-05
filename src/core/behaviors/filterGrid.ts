/**
 * filterGrid: a filter bar over a list of items (the /projects index, Brief §10).
 * - Buttons `[data-filter="<id>"]` (empty value = All) are toggle buttons: the active one has
 *   `aria-pressed="true"`; `data-filter-label` names it in the status (else its text). Items carry `data-filter-item` and `data-categories="a b c"`.
 * - The choice lives in the URL (`?c=<id>`, replaceState, so no extra history entries), and a
 *   deep link restores it on load. An unknown id shows the empty state (`[data-filter-empty]`,
 *   with a `[data-filter-reset]` button) instead of silently showing everything.
 * - Layout changes animate with GSAP Flip (items move, leavers fade/shrink out, arrivals in);
 *   reduced motion just swaps. `[data-filter-status]` (a polite live region) says what is shown.
 * Opts: param (query key, default 'c'); noun / nouns for the status (default project/projects).
 * Without JS the server renders every item and CSS hides the bar (`.no-js`).
 */
import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip';
import { dur, ease } from '../motion/easing';
import { prefersReducedMotion } from '../motion/reducedMotion';
import { str } from './opts';
import type { Cleanup } from './types';

export const name = 'filterGrid';

export interface FilterGridOpts {
  param: string;
  noun: string;
  nouns: string;
}

/** The filter named in a query string, or null for All (absent or empty). */
export function parseFilter(search: string, param = 'c'): string | null {
  const value = new URLSearchParams(search).get(param)?.trim().toLowerCase();
  return value ? value : null;
}

/** `href` with the filter set (or removed for All), keeping the path and hash. */
export function filterUrl(href: string, value: string | null, param = 'c'): string {
  const url = new URL(href);
  if (value) url.searchParams.set(param, value);
  else url.searchParams.delete(param);
  return `${url.pathname}${url.search}${url.hash}`;
}

const matches = (item: HTMLElement, value: string | null) =>
  !value || (item.dataset.categories ?? '').split(/\s+/).includes(value);

export function attach(el: HTMLElement, opts: Partial<FilterGridOpts> = {}): Cleanup {
  const param = str(opts.param, 'c');
  const one = str(opts.noun, 'project');
  const many = str(opts.nouns, 'projects');
  const buttons = [...el.querySelectorAll<HTMLButtonElement>('[data-filter]')];
  const items = [...el.querySelectorAll<HTMLElement>('[data-filter-item]')];
  const empty = el.querySelector<HTMLElement>('[data-filter-empty]');
  const status = el.querySelector<HTMLElement>('[data-filter-status]');
  const reset = el.querySelector<HTMLElement>('[data-filter-reset]');
  gsap.registerPlugin(Flip);
  let flip: gsap.core.Timeline | null = null;

  const labelOf = (value: string | null) => {
    const b = buttons.find((x) => (x.dataset.filter || null) === value);
    return b?.dataset.filterLabel ?? b?.textContent?.trim() ?? value ?? '';
  };

  const apply = (value: string | null, animate: boolean) => {
    buttons.forEach((b) =>
      b.setAttribute('aria-pressed', String((b.dataset.filter || null) === value)),
    );
    const state = animate && !prefersReducedMotion() ? Flip.getState(items) : null;
    flip?.progress(1).kill();
    let shown = 0;
    items.forEach((item) => {
      const on = matches(item, value);
      item.style.display = on ? '' : 'none';
      if (on) shown++;
    });
    if (empty) empty.hidden = shown > 0;
    if (status) {
      const noun = shown === 1 ? one : many;
      status.textContent = value
        ? `Showing ${shown} ${noun} in ${labelOf(value)}.`
        : `Showing all ${shown} ${noun}.`;
    }
    if (state) {
      flip = Flip.from(state, {
        duration: dur('slow'),
        ease: ease('out'),
        absolute: true,
        scale: true,
        onEnter: (els) =>
          gsap.fromTo(
            els,
            { opacity: 0, scale: 0.92 },
            { opacity: 1, scale: 1, duration: dur('base') },
          ),
        onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.92, duration: dur('fast') }),
      });
    }
  };

  const choose = (value: string | null) => {
    apply(value, true);
    history.replaceState(history.state, '', filterUrl(location.href, value, param));
  };
  const onBar = (e: Event) => {
    const button = (e.target as Element).closest<HTMLButtonElement>('[data-filter]');
    if (button && el.contains(button)) choose(button.dataset.filter || null);
  };
  const onReset = () => {
    choose(null);
    buttons.find((b) => !b.dataset.filter)?.focus();
  };

  apply(parseFilter(location.search, param), false);
  el.addEventListener('click', onBar);
  reset?.addEventListener('click', onReset);
  return () => {
    el.removeEventListener('click', onBar);
    reset?.removeEventListener('click', onReset);
    flip?.progress(1).kill();
    items.forEach((item) => item.style.removeProperty('display'));
  };
}
