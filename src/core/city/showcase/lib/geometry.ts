// Stage px: the 1080 × 1080 stage is scaled as a whole to fit the window.
export const STAGE = 1080;

/** The middle card: 400 × 520, centred on the stage */
export const CARD_W = 400;
export const CARD_H = 520;
/** The city's signs and the site's panels have two opposite corners cut off: top right and bottom left, by this much */
export const CUT = 26;
export const CX = 540;
export const CY = 540;
export const HW = CARD_W / 2;
export const HH = CARD_H / 2;
export const TOP = CY - HH; // 280: where the beam meets the card
export const BOT = CY + HH; // 800: where the light leaves it

/** Each card's face is drawn at 2.4 × into its own canvas, the texture the track bends */
export const TEXTURE_SCALE = 2.4;

/** The bendable mesh under each card: 96 × 28 quads over the card plus 90 px all round for its soft edge */
export const MESH_COLS = 96;
export const MESH_ROWS = 28;
export const MESH_MARGIN = 90;

/** Stage px from the middle to a neighbour's centre, before the bend */
export const SPACING = 474;
/** Cards further than this from the middle (in places) are off the stage after the bend, so aren't drawn */
export const VISIBLE = 1.9;

/** Where a card in place p (0 the middle, ±1 the neighbours) sits before the bend: x from the middle, and scale */
export function place(p: number) {
  const ap = Math.abs(p),
    s = 1 - 0.16 * Math.min(ap, 1) - 0.06 * Math.max(ap - 1, 0);
  const x = Math.sign(p) * (SPACING * Math.min(ap, 1) + (ap > 1 ? (ap - 1) * SPACING * 1.05 : 0));
  return { x, s };
}
