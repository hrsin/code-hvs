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

/** The form's width at its narrowest and at its widest, and what it leaves to the list of sections on its left. */
const FORM = { least: 332, most: 440, list: 84 };

/**
 * In the window beside the page's left edge, up to the bar at the spot's right side. Where that is too near for a form,
 * it reaches past the bar: the list of sections on the left stays free.
 */
export function panePlace(spot: Spot, view: View): { left: number; width: number } {
  const bar = spot.x + spot.w - EDGE;
  const width = Math.max(FORM.least, Math.min(FORM.most, bar - FORM.list));
  return {
    left: within(Math.max(FORM.list, bar - width), view.w - EDGE - width),
    width,
  };
}
