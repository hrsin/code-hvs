/**
 * Turns component props into the data attributes the behavior runtime reads (Brief §6, level 3).
 * Used by every component, so `behaviors` / `behaviorOpts` work the same everywhere.
 *
 * - `defaults` are a component's built-in behaviors (e.g. Button → ripple).
 * - Instance `behaviors` add to them; prefix a name with `-` to remove a default (`['-ripple']`).
 */
import type { BehaviorName } from '@core/behaviors';

/** Known behavior names autocomplete; any string is accepted for custom registrations. */
export type BehaviorList = readonly (BehaviorName | `-${BehaviorName}` | (string & {}))[] | string;
export type BehaviorOptsMap = Partial<
  Record<BehaviorName | (string & {}), Record<string, unknown>>
>;

/** Props every component accepts for per-instance behaviors. */
export interface BehaviorProps {
  behaviors?: BehaviorList;
  behaviorOpts?: BehaviorOptsMap;
}

export interface BehaviorDataAttrs {
  'data-behavior'?: string;
  'data-behavior-opts'?: string;
}

export function behaviorAttrs(
  list?: BehaviorList,
  opts?: BehaviorOptsMap,
  defaults: readonly string[] = [],
): BehaviorDataAttrs {
  const items = typeof list === 'string' ? list.split(/\s+/).filter(Boolean) : [...(list ?? [])];
  const removed = new Set(items.filter((n) => n.startsWith('-')).map((n) => n.slice(1)));
  const names = [...new Set([...defaults, ...items.filter((n) => !n.startsWith('-'))])].filter(
    (n) => !removed.has(n),
  );
  const out: BehaviorDataAttrs = {};
  if (names.length) out['data-behavior'] = names.join(' ');
  if (opts && Object.keys(opts).length) out['data-behavior-opts'] = JSON.stringify(opts);
  return out;
}
