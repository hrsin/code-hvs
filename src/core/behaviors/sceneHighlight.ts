/**
 * sceneHighlight: ask the 3D scene to light related objects while this element is hovered or
 * focused (a project card lights its billboard or prop; a skill chip lights several). The behavior
 * only dispatches `hvs:scene-highlight` on `document`; the scene adapter forwards it to
 * `scene.highlight(ids)`, so core behaviors never touch the scene. Related DOM elements (opt
 * `related`, a selector) get `data-related` at the same time.
 * With `toggle`, a click/tap pins the highlight on until clicked again or another element takes
 * over (touch has no hover; keyboard Enter/Space works the same); a <button> gets `aria-pressed`.
 * One highlight is live page-wide at a time.
 * Opts: ids (space-separated scene object ids), related (selector), toggle (false).
 * Not motion; unaffected by reduced motion (the scene decides how to show it).
 */
import { bool, str } from './opts';
import { noop, type Cleanup } from './types';

export const name = 'sceneHighlight';
export const SCENE_HIGHLIGHT_EVENT = 'hvs:scene-highlight';
/** Set on the element while its highlight is on (CSS can mirror it). */
export const ACTIVE_ATTR = 'data-highlighted';
/** Set on related elements while the highlight is on. */
export const RELATED_ATTR = 'data-related';

export interface SceneHighlightDetail {
  /** Scene object ids to light; empty clears. */
  ids: string[];
  /** The element that asked. */
  source: Element;
}

export interface SceneHighlightOpts {
  ids: string;
  related: string;
  toggle: boolean;
}

/** The element whose highlight is live, and how to switch it off when another takes over. */
let owner: { el: Element; release: () => void } | null = null;

const send = (ids: string[], source: Element) =>
  document.dispatchEvent(
    new CustomEvent<SceneHighlightDetail>(SCENE_HIGHLIGHT_EVENT, { detail: { ids, source } }),
  );

export function attach(el: HTMLElement, opts: Partial<SceneHighlightOpts> = {}): Cleanup {
  const ids = str(opts.ids, '').split(/\s+/).filter(Boolean);
  const relatedSel = str(opts.related, '');
  if (ids.length === 0 && !relatedSel) return noop;
  const toggle = bool(opts.toggle, false);
  const pressable = toggle && el instanceof HTMLButtonElement;
  let pinned = false;
  let marked: Element[] = [];

  const setPinned = (value: boolean) => {
    pinned = value;
    if (pressable) el.setAttribute('aria-pressed', String(value));
  };
  const unmark = () => {
    marked.forEach((m) => m.removeAttribute(RELATED_ATTR));
    marked = [];
  };
  const release = () => {
    setPinned(false);
    el.removeAttribute(ACTIVE_ATTR);
    unmark();
  };
  const on = () => {
    if (owner?.el === el) return;
    owner?.release();
    owner = { el, release };
    el.setAttribute(ACTIVE_ATTR, '');
    if (relatedSel) {
      marked = [...document.querySelectorAll(relatedSel)].filter((m) => m !== el);
      marked.forEach((m) => m.setAttribute(RELATED_ATTR, ''));
    }
    send(ids, el);
  };
  const off = () => {
    if (owner?.el !== el || pinned) return;
    owner = null;
    release();
    send([], el);
  };

  // Keyboard focus moving inside the element is not a leave.
  const onFocusOut = (e: FocusEvent) => {
    if (!(e.relatedTarget instanceof Node && el.contains(e.relatedTarget))) off();
  };
  const onEnter = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') on();
  };
  const onLeave = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' && !el.contains(document.activeElement)) off();
  };
  const onClick = () => {
    if (pinned && owner?.el === el) {
      setPinned(false);
      off();
    } else {
      on();
      setPinned(true);
    }
  };

  if (pressable) el.setAttribute('aria-pressed', 'false');
  el.addEventListener('pointerenter', onEnter);
  el.addEventListener('pointerleave', onLeave);
  el.addEventListener('focusin', on);
  el.addEventListener('focusout', onFocusOut);
  if (toggle) el.addEventListener('click', onClick);
  return () => {
    el.removeEventListener('pointerenter', onEnter);
    el.removeEventListener('pointerleave', onLeave);
    el.removeEventListener('focusin', on);
    el.removeEventListener('focusout', onFocusOut);
    if (toggle) el.removeEventListener('click', onClick);
    setPinned(false);
    off();
    if (pressable) el.removeAttribute('aria-pressed');
  };
}
