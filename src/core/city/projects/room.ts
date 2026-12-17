// The shape of the projects wall, and where you stand along it. Only numbers: wall.ts draws with them.

/** A screen's drawing: 8 by 5. */
export const ASPECT = 8 / 5;
/** From one screen's middle to the next, in screens: the rest is the gap. */
export const PITCH = 1.07;
/** Fewer screens than this would show twice at once, so the wall ends instead of going round. */
const ROUND_FROM = 5;

export interface Room {
  /** Size of the middle screen, and the height its middle hangs at. */
  width: number;
  height: number;
  middle: number;
  /** For each column of the canvas: where on the wall it looks (in screens from the middle one's middle)… */
  along: Float32Array;
  /** …and how much larger the wall looks there than in the middle. */
  near: Float32Array;
}

/**
 * The wall is the inside of a round room. The eye stands behind the room's middle, so the wall comes nearer, and
 * larger, towards the sides. `w` and `h` are the canvas in its own pixels, `scale` those per CSS pixel.
 */
export function measureRoom(w: number, h: number, scale: number): Room {
  const css = w / scale;
  const share = css < 700 ? 0.84 : css < 1000 ? 0.6 : 0.43;
  const height = Math.min(h * 0.64, (w * share) / ASPECT);
  const width = height * ASPECT;
  const radius = width * (css < 700 ? 2.1 : 1.42);
  const back = radius * 0.42;
  const front = radius + back;
  const along = new Float32Array(w);
  const near = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    const a = Math.atan((x + 0.5 - w / 2) / front);
    const side = back * Math.sin(a);
    const reach = back * Math.cos(a) + Math.sqrt(radius * radius - side * side);
    const depth = reach * Math.cos(a);
    along[x] = (Math.atan2(reach * Math.sin(a), depth - back) * radius) / width;
    near[x] = front / depth;
  }
  return { width, height, middle: h * 0.42, along, near };
}

export const goesRound = (count: number): boolean => count >= ROUND_FROM;
const wrap = (k: number, n: number): number => ((k % n) + n) % n;

/** The screen in the middle when you stand at `pos`. */
export const standingAt = (pos: number, count: number): number =>
  goesRound(count)
    ? wrap(Math.round(pos), count)
    : Math.min(count - 1, Math.max(0, Math.round(pos)));

/** How many screens the one at `index` is from the middle: the short way, where the wall goes round. */
export const offset = (index: number, pos: number, count: number): number =>
  goesRound(count) ? wrap(index - pos + count / 2, count) - count / 2 : index - pos;

/** Keeps a place on the wall: it has ends when it doesn't go round. */
export const within = (pos: number, count: number): number =>
  goesRound(count) ? pos : Math.min(count - 1, Math.max(0, pos));

/** A drag past an end of the wall gives a little. */
export function stretch(pos: number, count: number): number {
  const kept = within(pos, count);
  return kept + (pos - kept) * 0.3;
}

/**
 * Whether the wheel moves the wall, or is left to scroll the page. The wheel never goes round: past the last
 * project, or before the first, the page takes over, so nobody is caught on the wall.
 */
export const takesWheel = (delta: number, pos: number, count: number): boolean => {
  const k = standingAt(pos, count);
  return delta > 0 ? k < count - 1 : delta < 0 && k > 0;
};
