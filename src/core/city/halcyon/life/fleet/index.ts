import { cab, bus } from './workers';
import { mule } from './mule';
import { comet } from './rockets';
import { saucer } from './saucer';
import { duster } from './drifters';
import { hornet } from './hornet';
import { meteor } from './meteor';
import { monarch } from './monarch';
import { razor } from './wedges';
import { warden } from './warden';
import type { Detail, Shape } from './parts';
type RGB = [number, number, number];
/** Body colour, second colour, accent light. */
export type Livery = [RGB, RGB, RGB];
export interface Type {
  name: string;
  build: (lod: Detail) => Shape;
  share: number;
  parks: boolean;
  liveries: Livery[];
}

const CREAM: RGB = [0.62, 0.55, 0.4];
const CYAN: RGB = [0.1, 0.8, 1];
const ROSE: RGB = [1, 0.1, 0.4];
const AMBER: RGB = [1, 0.5, 0.08];
const LIME: RGB = [0.35, 1, 0.3];
const VIOLET: RGB = [0.55, 0.2, 1];
const INK: RGB = [0.035, 0.04, 0.05];
const BONE: RGB = [0.55, 0.52, 0.46];
/** Every kind of vehicle in the city, with how common it is and what it may be painted. All are our own designs. */
export const FLEET: Type[] = [
  {
    name: 'comet',
    build: comet,
    share: 11,
    parks: true,
    liveries: [
      [[0.36, 0.03, 0.025], CREAM, CYAN],
      [[0.03, 0.17, 0.2], CREAM, AMBER],
      [[0.5, 0.25, 0.05], [0.12, 0.05, 0.04], CYAN],
      [[0.4, 0.42, 0.45], [0.35, 0.04, 0.03], ROSE],
      [[0.12, 0.26, 0.16], CREAM, AMBER],
    ],
  },
  {
    name: 'razor',
    build: razor,
    share: 17,
    parks: true,
    liveries: [
      [INK, [0.12, 0.12, 0.13], CYAN],
      [[0.3, 0.31, 0.33], INK, ROSE],
      [[0.42, 0.05, 0.04], INK, AMBER],
      [[0.06, 0.09, 0.2], [0.2, 0.2, 0.22], VIOLET],
      [[0.5, 0.42, 0.06], INK, LIME],
    ],
  },
  {
    name: 'duster',
    build: duster,
    share: 13,
    parks: true,
    liveries: [
      [[0.42, 0.29, 0.18], [0.4, 0.1, 0.05], AMBER],
      [[0.5, 0.46, 0.38], [0.08, 0.2, 0.28], CYAN],
      [[0.2, 0.24, 0.16], [0.5, 0.36, 0.1], LIME],
    ],
  },
  {
    name: 'cab',
    build: cab,
    share: 18,
    parks: true,
    liveries: [
      [[0.62, 0.36, 0.03], CREAM, AMBER],
      [[0.62, 0.36, 0.03], CREAM, AMBER],
      [[0.55, 0.3, 0.03], INK, LIME],
    ],
  },
  {
    name: 'saucer',
    build: saucer,
    share: 8,
    parks: true,
    liveries: [
      [[0.22, 0.42, 0.4], CREAM, AMBER],
      [[0.5, 0.24, 0.24], BONE, CYAN],
      [[0.44, 0.46, 0.48], [0.05, 0.16, 0.24], ROSE],
    ],
  },
  {
    name: 'monarch',
    build: monarch,
    share: 6,
    parks: true,
    liveries: [
      [[0.36, 0.03, 0.025], CREAM, CYAN],
      [[0.03, 0.15, 0.17], BONE, CYAN],
      [[0.05, 0.06, 0.09], [0.3, 0.3, 0.32], CYAN],
    ],
  },
  {
    name: 'mule',
    build: mule,
    share: 9,
    parks: false,
    liveries: [
      [[0.5, 0.22, 0.03], [0.14, 0.22, 0.25], AMBER],
      [[0.12, 0.2, 0.24], [0.42, 0.14, 0.06], CYAN],
      [[0.4, 0.38, 0.33], [0.26, 0.28, 0.2], AMBER],
    ],
  },
  {
    name: 'bus',
    build: bus,
    share: 5,
    parks: false,
    liveries: [
      [[0.07, 0.24, 0.22], CREAM, AMBER],
      [[0.42, 0.42, 0.42], [0.36, 0.05, 0.04], CYAN],
    ],
  },
  {
    name: 'warden',
    build: warden,
    share: 4,
    parks: false,
    liveries: [[[0.05, 0.06, 0.085], BONE, CYAN]],
  },
  {
    name: 'hornet',
    build: hornet,
    share: 9,
    parks: true,
    liveries: [
      [[0.45, 0.05, 0.03], INK, AMBER],
      [INK, BONE, ROSE],
      [[0.05, 0.25, 0.28], [0.5, 0.3, 0.05], LIME],
    ],
  },
];
/** One of a kind: never seen in traffic. */
export const LEAD: Type = {
  name: 'meteor',
  build: meteor,
  share: 0,
  parks: false,
  liveries: [[[0.3, 0.014, 0.013], CREAM, CYAN]],
};
export const typeNamed = (n: string): Type =>
  [LEAD, ...FLEET].find((t) => t.name === n) ?? FLEET[0]!;
