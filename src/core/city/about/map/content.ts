// The map's words: one step per stage (country, state, city) and the places marked.
import { copy } from '../../content';
import type { Step } from '../../contentTypes';

export type { Pin, Step } from '../../contentTypes';
export const steps = copy.about.map.steps as [Step, Step, Step];
export const homeLabel = copy.about.map.label;
export const pins = copy.about.map.pins;
