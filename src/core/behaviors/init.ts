/**
 * Behavior initializer (Brief §6). Scans for `[data-behavior="a b"]`, reads
 * `data-behavior-opts='{"a":{...}}'` and attaches each registered behavior once per element.
 * Cleanups live in a WeakMap so detached elements never leak through this module.
 * Call `initBehaviors()` on page load (and `astro:page-load`), `destroyBehaviors()` before a swap.
 */
import { devWarn } from '../utils/env';
import { getBehavior } from './registry';
import type { BehaviorOpts, Cleanup } from './types';

export const BEHAVIOR_ATTR = 'data-behavior';
export const BEHAVIOR_OPTS_ATTR = 'data-behavior-opts';
const SELECTOR = `[${BEHAVIOR_ATTR}]`;

const attached = new WeakMap<Element, Cleanup[]>();

export function parseBehaviorNames(value: string | null): string[] {
  return [...new Set((value ?? '').split(/\s+/).filter(Boolean))];
}

/** Parse the opts attribute; malformed JSON or a non-object yields `{}` plus a dev warning. */
export function parseBehaviorOpts(el: Element): Record<string, BehaviorOpts> {
  const raw = el.getAttribute(BEHAVIOR_OPTS_ATTR);
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, BehaviorOpts>;
    }
    devWarn(`${BEHAVIOR_OPTS_ATTR} must be a JSON object keyed by behavior name`, el);
  } catch {
    devWarn(`Invalid JSON in ${BEHAVIOR_OPTS_ATTR}`, el);
  }
  return {};
}

function candidates(root: ParentNode): Element[] {
  const list = [...root.querySelectorAll(SELECTOR)];
  if (root instanceof Element && root.matches(SELECTOR)) list.unshift(root);
  return list;
}

function attachElement(el: HTMLElement): void {
  if (attached.has(el)) return;
  const opts = parseBehaviorOpts(el);
  const cleanups: Cleanup[] = [];
  for (const name of parseBehaviorNames(el.getAttribute(BEHAVIOR_ATTR))) {
    const behavior = getBehavior(name);
    if (!behavior) {
      devWarn(`Unknown behavior "${name}"`, el);
      continue;
    }
    const own = opts[name];
    try {
      cleanups.push(behavior.attach(el, own && typeof own === 'object' ? own : {}));
    } catch (error) {
      // One faulty behavior must not take down the rest of the page.
      devWarn(`Behavior "${name}" failed to attach`, error);
    }
  }
  attached.set(el, cleanups);
}

/** Attach behaviors under `root` (inclusive). Idempotent. Returns the number of elements handled. */
export function initBehaviors(root: ParentNode = document): number {
  const els = candidates(root).filter(
    (el): el is HTMLElement => el instanceof HTMLElement && !attached.has(el),
  );
  els.forEach(attachElement);
  return els.length;
}

/** Run and forget the cleanups of every attached element under `root` (inclusive). */
export function destroyBehaviors(root: ParentNode = document): void {
  for (const el of candidates(root)) {
    const cleanups = attached.get(el);
    if (!cleanups) continue;
    attached.delete(el);
    for (const cleanup of cleanups) {
      try {
        cleanup();
      } catch (error) {
        devWarn('Behavior cleanup failed', error);
      }
    }
  }
}

export function hasBehaviors(el: Element): boolean {
  return attached.has(el);
}
