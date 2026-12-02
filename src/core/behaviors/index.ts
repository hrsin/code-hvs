/** Public entry for the behavior system. Each module exports `name` + `attach` (a Behavior). */
import * as glitch from './glitch';
import * as magnetic from './magnetic';
import { registerBehavior } from './registry';
import * as reveal from './reveal';
import * as ripple from './ripple';
import * as scramble from './scramble';
import type { Behavior } from './types';

export const DEFAULT_BEHAVIORS: readonly Behavior[] = [magnetic, ripple, reveal, scramble, glitch];

export function registerDefaultBehaviors(): void {
  DEFAULT_BEHAVIORS.forEach((b) => registerBehavior(b));
}

export { destroyBehaviors, initBehaviors } from './init';
export { getBehavior, listBehaviors, registerBehavior } from './registry';
export type { Behavior, BehaviorOpts, Cleanup } from './types';
