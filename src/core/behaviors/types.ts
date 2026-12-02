/** Undoes everything `attach` did: listeners, observers, timers, inline styles, injected nodes. */
export type Cleanup = () => void;

/** Options for one behavior, as parsed from `data-behavior-opts` (keyed by behavior name). */
export type BehaviorOpts = Record<string, unknown>;

/**
 * A behavior enhances one element. Module shape (CLAUDE.md §3):
 * `export const name = 'magnetic'; export function attach(el, opts): Cleanup`.
 * `attach` must be safe under reduced motion and on touch (return a no-op cleanup if it
 * doesn't apply) and the returned cleanup must leave no listeners behind.
 */
export interface Behavior<O extends BehaviorOpts = BehaviorOpts> {
  readonly name: string;
  attach(el: HTMLElement, opts: Partial<O>): Cleanup;
}

export const noop: Cleanup = () => {};
