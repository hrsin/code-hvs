import type { Tier as All } from '../halcyon/engine/quality';

/** What the city can be drawn at; `off` is the site's own (../quality.ts). */
export type Tier = Exclude<All, 'off'>;
