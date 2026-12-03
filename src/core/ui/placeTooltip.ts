/**
 * Where to put a floating label next to a point (the scene's HUD tooltip): above-right of the
 * point by default, flipped to the left or below when it would leave the viewport, and finally
 * clamped so it always stays fully inside it (with `margin` to spare).
 */
export interface Box {
  w: number;
  h: number;
}

export function placeTooltip(
  point: { x: number; y: number },
  size: Box,
  viewport: Box,
  gap: number,
  margin: number,
): { x: number; y: number } {
  let x = point.x + gap;
  if (x + size.w > viewport.w - margin) x = point.x - gap - size.w;
  let y = point.y - gap - size.h;
  if (y < margin) y = point.y + gap;
  const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  return {
    x: Math.round(clamp(x, margin, viewport.w - size.w - margin)),
    y: Math.round(clamp(y, margin, viewport.h - size.h - margin)),
  };
}
