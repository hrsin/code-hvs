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

/** The form's width: at its narrowest, and at its widest; and the space between two bars it is hung in as it is. */
const FORM = { least: 340, most: 480, space: 320 };

/**
 * Between two bars of the window, along the right one, which stands beside the Herald. Where the space between them is
 * too narrow for a form, it reaches over the left one.
 */
export function panePlace(spot: Spot, view: View): { left: number; width: number } {
  const width = spot.w < FORM.space ? FORM.least : Math.min(FORM.most, spot.w - 2 * EDGE);
  return {
    left: Math.max(EDGE, Math.min(spot.x + spot.w - EDGE, view.w - view.tab) - width),
    width,
  };
}
