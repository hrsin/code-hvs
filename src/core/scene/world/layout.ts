/**
 * World layout constants: one place for where the deck, the street and every prop sit, so the
 * skyline generator can keep clear of the props and waypoints can frame them.
 * Units are metres. −z points from the deck towards the city; +x is to the right of the hero view.
 */
export const STREET_Y = -80;

/** The deck (roof of our own tower). */
export const DECK = { minX: -8, maxX: 8, minZ: -4, maxZ: 6, y: 0 } as const;

/** Footprints (x, z centre + half extents) the skyline must leave empty. */
export interface Footprint {
  id: string;
  x: number;
  z: number;
  hw: number;
  hd: number;
}

export const RESERVED: readonly Footprint[] = [
  // Our own tower under the deck (plus a margin so nothing clips the railing).
  { id: 'home-tower', x: 0, z: 1, hw: 14, hd: 12 },
  { id: 'battery-tower', x: -24, z: -40, hw: 9, hd: 9 },
  { id: 'pcb-tower', x: 26, z: -36, hw: 10, hd: 10 },
  // Billboard pylons on the right, mid-distance.
  { id: 'billboards', x: 32, z: -72, hw: 16, hd: 20 },
];

/** Prop anchor points (world positions) shared with props and waypoints. */
export const ANCHORS = {
  workstation: [4.5, 0, 1],
  ev: [-5.8, 0, -2.4],
  lidar: [0, 1.15, -4.2],
  batteryTower: [-24, STREET_Y, -40],
  pcbTower: [26, STREET_Y, -36],
  billboards: [32, 0, -72],
} as const;

export function overlapsReserved(
  x: number,
  z: number,
  hw: number,
  hd: number,
  reserved: readonly Footprint[] = RESERVED,
): boolean {
  return reserved.some((r) => Math.abs(x - r.x) < hw + r.hw && Math.abs(z - r.z) < hd + r.hd);
}
