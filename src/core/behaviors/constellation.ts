/**
 * constellation: the optional skills ↔ evidence map on `/skills` (Brief §10).
 * - `[data-constellation-toggle]` (a button) shows / hides `[data-constellation-panel]`
 *   (`hidden`), with `aria-expanded`; the root gets `data-open` (CSS draws the edges in).
 * - Highlighting: pointing at a graph node (`[data-node="<id>"]`), or pointing at / focusing a
 *   list entry (`[data-graph-id="<id>"]`), lights that node, its neighbours and the edges between
 *   (`data-lit` on nodes / edges `[data-edge="<from> <to>"]`, `data-highlight` on the root).
 * The map is decorative (`aria-hidden`): the skill list is the accessible equivalent, and
 * focusing a list entry is the keyboard route to the same highlight.
 * Opts: neighbours (node id → ids), normally written by the server as JSON.
 */
import type { Cleanup } from './types';

export const name = 'constellation';

export interface ConstellationOpts {
  neighbours: Record<string, string[]>;
}

export function attach(el: HTMLElement, opts: Partial<ConstellationOpts> = {}): Cleanup {
  const neighbours = opts.neighbours ?? {};
  const toggle = el.querySelector<HTMLButtonElement>('[data-constellation-toggle]');
  const panel = el.querySelector<HTMLElement>('[data-constellation-panel]');
  const nodes = [...el.querySelectorAll<SVGElement>('[data-node]')];
  const edges = [...el.querySelectorAll<SVGElement>('[data-edge]')];

  const highlight = (id: string | null) => {
    const lit = new Set(id ? [id, ...(neighbours[id] ?? [])] : []);
    if (id) el.setAttribute('data-highlight', id);
    else el.removeAttribute('data-highlight');
    nodes.forEach((n) => n.toggleAttribute('data-lit', lit.has(n.dataset.node ?? '')));
    edges.forEach((e) => {
      const [from, to] = (e.dataset.edge ?? '').split(' ');
      e.toggleAttribute('data-lit', !!id && (from === id || to === id));
    });
  };

  const setOpen = (open: boolean) => {
    if (!panel || !toggle) return;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    el.toggleAttribute('data-open', open);
    if (!open) highlight(null);
  };
  const onToggle = () => setOpen(panel?.hidden === true);

  const idFrom = (target: EventTarget | null) =>
    (target as Element | null)?.closest<HTMLElement | SVGElement>('[data-node], [data-graph-id]')
      ?.dataset;
  const onOver = (e: Event) => {
    const d = idFrom(e.target);
    const id = d?.node ?? d?.graphId;
    if (id) highlight(id);
  };
  const onOut = (e: Event) => {
    const next = (e as FocusEvent | PointerEvent).relatedTarget;
    if (!next || !idFrom(next)) highlight(null);
  };

  toggle?.addEventListener('click', onToggle);
  el.addEventListener('pointerover', onOver);
  el.addEventListener('pointerout', onOut);
  el.addEventListener('focusin', onOver);
  el.addEventListener('focusout', onOut);
  setOpen(false);
  return () => {
    toggle?.removeEventListener('click', onToggle);
    el.removeEventListener('pointerover', onOver);
    el.removeEventListener('pointerout', onOut);
    el.removeEventListener('focusin', onOver);
    el.removeEventListener('focusout', onOut);
    highlight(null);
    el.removeAttribute('data-open');
  };
}
