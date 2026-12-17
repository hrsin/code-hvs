// The street grid. One avenue runs down -Z toward the moons; a regular grid of blocks
// flanks it. Every system (buildings, ground shader, traffic, pedestrians, signs) reads these
// numbers, so the street layout stays coherent instead of buildings being scattered.

export const AVENUE_HALF = 13; // road half width (3 lanes each way, 4.3 m)
export const AVENUE_WALK = 6; // sidewalk width on the avenue
export const FRONT = AVENUE_HALF + AVENUE_WALK; // x where avenue-facing buildings start (19)
export const LANE_W = 4.3;

export const Z_STREET0 = 60; // first cross street centre
export const Z_PERIOD = 90; // cross street spacing
export const STREET_HALF = 9; // cross street half width incl. sidewalks (road half = 6)
export const ROAD_HALF = 6;

export const BLOCK_W = 76; // block width across X
export const X_PERIOD = BLOCK_W + STREET_HALF * 2; // 94
export const X_STREET0 = FRONT + BLOCK_W + STREET_HALF; // 104

export const CITY_Z_MIN = -1500;
export const CITY_Z_MAX = 160;
export const COLUMNS_PER_SIDE = 7;

/** Elevated roadways running across the city (along X) above these cross streets. */
export const SKYWAYS = [
  { k: 3, y: 72 },
  { k: 8, y: 88 },
  { k: 11, y: 62 },
] as const;
export const SKYWAY_HALF = 7; // deck half width
export const SKYWAY_SPAN = 690; // runs from -span to +span

export interface Block {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  col: number; // 0 = touches the avenue
  side: -1 | 1;
}

export function crossStreetZ(k: number): number {
  return Z_STREET0 - Z_PERIOD * k;
}

export function blocks(): Block[] {
  const out: Block[] = [];
  for (let k = 0; crossStreetZ(k + 1) > CITY_Z_MIN; k++) {
    const zTop = crossStreetZ(k) - STREET_HALF;
    const zBot = crossStreetZ(k + 1) + STREET_HALF;
    for (let c = 0; c < COLUMNS_PER_SIDE; c++) {
      const x0 = FRONT + c * X_PERIOD;
      const x1 = x0 + BLOCK_W;
      for (const side of [-1, 1] as const) {
        out.push({
          x0: side === 1 ? x0 : -x1,
          x1: side === 1 ? x1 : -x0,
          z0: zBot,
          z1: zTop,
          col: c,
          side,
        });
      }
    }
  }
  return out;
}

/** Places where the generator must leave room: plazas for props and sight lines for the camera. */
export interface Zone {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  maxH: number; // 0 = no building at all
}

// Landmark sites, in world metres. Kept here so camera stations and props agree.
export const SITES = {
  // x - w/2 is the wall the experience board hangs on (z is the board's centre). `model` is the tower that stands
  // there: placed so the bow front of its middle tier (y 112-212) meets that wall, its wider foot reaching x 22.
  monolith: {
    x: 50,
    z: -255,
    w: 42,
    d: 52,
    h: 300,
    model: { design: 'Corporate_6', x: 56.4, z: -258.5, w: 70, h: 330 },
  },
  plaza: { x: 57, z: -435, car: { x: 32, z: -432 } },
  datatower: { x: -56, z: -615, w: 40, h: 230 },
  deck: { x: 52, z: -795, w: 46, h: 170 },
  moon: { x: -850, y: 1400, z: -6300 }, // the near moon: big, off to the left
  farMoon: { x: 1950, y: 1850, z: -9150 }, // smaller and much farther back, to the right
  train: { z: crossStreetZ(6), y: 24 }, // over the cross street behind the plaza
} as const;

/**
 * Where the projects camera stands (rig key 5): 10.9 m out from the car, on the plaza's avenue side, at eye
 * height; the orbit showcase turns its front card toward it. From here the 1.6 m front card fills ~35 % of the
 * view (fov 40) and the car shows beneath the ring.
 */
export const PROJECTS_EYE = {
  x: SITES.plaza.car.x - 0.82 * 10.9,
  y: 2.35,
  z: SITES.plaza.car.z + 0.57 * 10.9,
};

/** The projects stage: a low platform round the race car (the orbit showcase rings it). */
export const STAGE = {
  platform: {
    x0: SITES.plaza.car.x - 9,
    x1: SITES.plaza.car.x + 9,
    z0: SITES.plaza.car.z - 9,
    z1: SITES.plaza.car.z + 9,
    h: 0.06,
  },
} as const;

/**
 * The studio: one room cut into the deck tower's south-west corner. Its south wall (z0, the
 * tower's south face) is floor-to-ceiling glass looking down the city at the moons.
 */
export const ROOM = {
  x0: SITES.deck.x - SITES.deck.w / 2 + 2, // 31
  x1: SITES.deck.x - SITES.deck.w / 2 + 11.5, // 40.5
  z0: SITES.deck.z - SITES.deck.w / 2, // -818, the glass
  z1: SITES.deck.z - SITES.deck.w / 2 + 7.5, // -810.5, the back wall
  y: 138, // floor
  h: 4, // floor to ceiling
} as const;

export const ZONES: Zone[] = [
  // monolith footprint is reserved and built separately
  { x0: 19, x1: 95, z0: -291, z1: -219, maxH: 0 },
  // project plaza: open block
  { x0: 19, x1: 95, z0: -471, z1: -399, maxH: 0 },
  // data tower block
  { x0: -95, x1: -19, z0: -651, z1: -579, maxH: 0 },
  // deck tower block
  { x0: 19, x1: 95, z0: -831, z1: -759, maxH: 0 },
  // sight line from the deck toward the moons: keep blocks in front lower than the deck
  { x0: -95, x1: 95, z0: -1100, z1: -831, maxH: 135 },
  // sight line from the skills camera to the data tower (avenue side)
  { x0: -95, x1: -19, z0: -579, z1: -560, maxH: 50 },
  // the about camera hovers over the west block opposite the monolith: keep that block under it
  { x0: -95, x1: -19, z0: -205, z1: -125, maxH: 115 },
  // keep the plaza readable from the avenue: low neighbours beside it
  { x0: 19, x1: 95, z0: -399, z1: -380, maxH: 40 },
];
