import { Quaternion, Vector3 } from 'three/webgpu';

/** One camera path: the arrival, a flight between two stops, or something the owner made. The same time always gives the same picture. */
export type Ease = 'smooth' | 'linear' | 'hold' | 'cut';

export type Triple = [number, number, number];

/** What the camera watches at a key: a fixed point, a named object, or the way it is going, some seconds ahead. */
export type Look = { point: Triple } | { object: string; offset?: Triple } | { ahead: number };

export interface Key {
  t: number;
  pos: Triple;
  /** Left out, attention simply keeps moving between the keys around this one. */
  look?: Look;
  fov: number;
  roll?: number;
  shift?: number;
  focus?: number;
  ease?: Ease;
}

export interface PathFile {
  version: 1;
  name: string;
  mood: string | null;
  loop: boolean;
  keys: Key[];
}

export interface Pose {
  pos: Vector3;
  turn: Quaternion;
  fov: number;
  shift: number;
  focus: number;
  /** Metres per second along the curve. */
  speed: number;
}

export const makePose = (): Pose => ({
  pos: new Vector3(),
  turn: new Quaternion(),
  fov: 50,
  shift: 0,
  focus: 0,
  speed: 0,
});

/** Finds named things to look at, such as the cruiser. */
export type Finder = (name: string) => Vector3 | undefined;

/** Everything a key may look at by name. The cruiser is where it waits at the first stop. */
export const NAMED: Readonly<Record<string, Triple>> = {
  herald: [0, 815, -1500],
  ledger: [60, 250, 640],
  deck: [260, 97, 120],
  tree: [150, 325, -760],
  room: [-309, 470, -246],
  cruiser: [-1, 346, 1153],
};
