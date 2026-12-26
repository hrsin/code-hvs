/** Public entry for the behavior system. Each module exports `name` + `attach` (a Behavior). */
import * as counter from './counter';
import * as cursorLabel from './cursorLabel';
import * as filterGrid from './filterGrid';
import * as glassLight from './glassLight';
import * as glitch from './glitch';
import * as magnetic from './magnetic';
import * as modal from './modal';
import * as modeSwap from './modeSwap';
import * as parallax from './parallax';
import { registerBehavior } from './registry';
import * as reorder from './reorder';
import * as reveal from './reveal';
import * as ripple from './ripple';
import * as scramble from './scramble';
import * as scrollTo from './scrollTo';
import * as sound from './sound';
import * as soundToggle from './soundToggle';
import * as tilt from './tilt';
import * as tooltip from './tooltip';
import type { Behavior } from './types';
import * as viewSelect from './viewSelect';

export const DEFAULT_BEHAVIORS: readonly Behavior[] = [
  magnetic,
  ripple,
  reveal,
  scramble,
  glitch,
  tilt,
  counter,
  parallax,
  cursorLabel,
  sound,
  soundToggle,
  tooltip,
  modal,
  scrollTo,
  filterGrid,
  glassLight,
  modeSwap,
  reorder,
  viewSelect,
];

export type BehaviorName =
  | 'magnetic'
  | 'ripple'
  | 'reveal'
  | 'scramble'
  | 'glitch'
  | 'tilt'
  | 'counter'
  | 'parallax'
  | 'cursorLabel'
  | 'sound'
  | 'soundToggle'
  | 'tooltip'
  | 'modal'
  | 'scrollTo'
  | 'filterGrid'
  | 'glassLight'
  | 'modeSwap'
  | 'reorder'
  | 'viewSelect';

export function registerDefaultBehaviors(): void {
  DEFAULT_BEHAVIORS.forEach((b) => registerBehavior(b));
}

export { destroyBehaviors, initBehaviors } from './init';
export { getBehavior, listBehaviors, registerBehavior } from './registry';
export { isSoundEnabled, setSoundEnabled } from './sound';
export type { Behavior, BehaviorOpts, Cleanup } from './types';
