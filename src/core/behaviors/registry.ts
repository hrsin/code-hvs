import type { Behavior, BehaviorOpts } from './types';

/** name → behavior module. Populated by `registerDefaultBehaviors()` or by hand in tests/ports. */
const registry = new Map<string, Behavior>();

export function registerBehavior<O extends BehaviorOpts>(behavior: Behavior<O>): void {
  registry.set(behavior.name, behavior as unknown as Behavior);
}

export function getBehavior(name: string): Behavior | undefined {
  return registry.get(name);
}

export function listBehaviors(): string[] {
  return [...registry.keys()];
}

/** Test helper: forget every registration. */
export function clearBehaviors(): void {
  registry.clear();
}
