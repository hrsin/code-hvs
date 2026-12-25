// From where something stands in the city, as the scene reports it, to where a plate of the page goes. No three.js.

/** A rectangle on the page, in pixels. */
export interface Spot {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface View {
  w: number;
  h: number;
  /** kept free along the right edge, for what stands there */
  tab: number;
}
/** What a plate keeps between itself and the edge of the page. */
export const EDGE = 12;

/** Never past the far end; and if there is no room at all, at the near one. */
const within = (v: number, end: number) => Math.max(EDGE, Math.min(v, end));

/** Centred under the spot, with its top at the spot's foot. */
export function platePlace(
  spot: Spot,
  size: { w: number; h: number },
  view: View,
): { left: number; top: number } {
  return {
    left: within(spot.x + spot.w / 2 - size.w / 2, view.w - view.tab - size.w),
    top: within(spot.y + spot.h, view.h - EDGE - size.h),
  };
}
