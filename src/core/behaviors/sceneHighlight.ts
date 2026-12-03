/**
 * sceneHighlight: ask the 3D scene to light related objects while this element is hovered or
 * focused (a project card lights its billboard or prop; a skill chip lights several). The behavior
 * only dispatches `hvs:scene-highlight` on `document`; the scene adapter forwards it to
 * `scene.highlight(ids)`, so core behaviors never touch the scene.
 * On touch (no hover), `toggle: true` makes a tap switch the highlight on and off instead.
 * Opts: ids (space-separated scene object ids), toggle (false).
 * Not motion; unaffected by reduced motion (the scene itself decides how to show it).
 */
import { hasFinePointer } from '../utils/media';
import { bool, str } from './opts';
import { noop, type Cleanup } from './types';

export const name = 'sceneHighlight';
export const SCENE_HIGHLIGHT_EVENT = 'hvs:scene-highlight';
/** Set on the element while its highlight is on (CSS can mirror it). */
export const ACTIVE_ATTR = 'data-highlighted';

export interface SceneHighlightDetail {
  /** Scene object ids to light; empty clears. */
  ids: string[];
  /** The element that asked (so a stale "clear" from another element can be ignored). */
  source: Element;
}

export interface SceneHighlightOpts {
  ids: string;
  toggle: boolean;
}

/** The element whose highlight is currently on, page-wide (one at a time). */
let owner: Element | null = null;

const send = (ids: string[], source: Element) =>
  document.dispatchEvent(
    new CustomEvent<SceneHighlightDetail>(SCENE_HIGHLIGHT_EVENT, { detail: { ids, source } }),
  );

export function attach(el: HTMLElement, opts: Partial<SceneHighlightOpts> = {}): Cleanup {
  const ids = str(opts.ids, '').split(/\s+/).filter(Boolean);
  if (ids.length === 0) return noop;
  const toggle = bool(opts.toggle, false);

  const on = () => {
    if (owner && owner !== el) owner.removeAttribute(ACTIVE_ATTR);
    owner = el;
    el.setAttribute(ACTIVE_ATTR, '');
    send(ids, el);
  };
  const off = () => {
    if (owner !== el) return;
    owner = null;
    el.removeAttribute(ACTIVE_ATTR);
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
    if (e.pointerType === 'touch') return;
    if (!el.contains(document.activeElement)) off();
  };
  const onTap = (e: MouseEvent) => {
    // Touch-only devices: a tap toggles (the element is not a link when `toggle` is used).
    if (hasFinePointer()) return;
    e.preventDefault();
    if (owner === el) off();
    else on();
  };

  el.addEventListener('pointerenter', onEnter);
  el.addEventListener('pointerleave', onLeave);
  el.addEventListener('focusin', on);
  el.addEventListener('focusout', onFocusOut);
  if (toggle) el.addEventListener('click', onTap);
  return () => {
    el.removeEventListener('pointerenter', onEnter);
    el.removeEventListener('pointerleave', onLeave);
    el.removeEventListener('focusin', on);
    el.removeEventListener('focusout', onFocusOut);
    if (toggle) el.removeEventListener('click', onTap);
    off();
  };
}
