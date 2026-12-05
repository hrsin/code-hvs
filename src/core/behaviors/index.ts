/** Public entry for the behavior system. Each module exports `name` + `attach` (a Behavior). */
import * as copyText from './copyText';
import * as counter from './counter';
import * as cursorLabel from './cursorLabel';
import * as drawLine from './drawLine';
import * as filterGrid from './filterGrid';
import * as constellation from './constellation';
import * as contactForm from './contactForm';
import * as glitch from './glitch';
import * as hscroll from './hscroll';
import * as magnetic from './magnetic';
import * as modal from './modal';
import * as parallax from './parallax';
import { registerBehavior } from './registry';
import * as reveal from './reveal';
import * as ripple from './ripple';
import * as sceneHighlight from './sceneHighlight';
import * as scramble from './scramble';
import * as scrollTo from './scrollTo';
import * as sound from './sound';
import * as soundToggle from './soundToggle';
import * as tilt from './tilt';
import * as tooltip from './tooltip';
import type { Behavior } from './types';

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
  sceneHighlight,
  hscroll,
  drawLine,
  copyText,
  filterGrid,
  constellation,
  contactForm,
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
  | 'sceneHighlight'
  | 'hscroll'
  | 'drawLine'
  | 'copyText'
  | 'filterGrid'
  | 'constellation'
  | 'contactForm';

export function registerDefaultBehaviors(): void {
  DEFAULT_BEHAVIORS.forEach((b) => registerBehavior(b));
}

export { destroyBehaviors, initBehaviors } from './init';
export { getBehavior, listBehaviors, registerBehavior } from './registry';
export { isSoundEnabled, setSoundEnabled } from './sound';
export type { Behavior, BehaviorOpts, Cleanup } from './types';
