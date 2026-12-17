import { FACE_H, FACE_W, FLOOR_H, FLOOR_W, type Hung } from './hang';
import { PITCH, offset, type Room } from './room';

export type { Hung } from './hang';

const DIM = 'rgba(5,6,14,0.6)'; // the screens beside the middle one are turned down
const CLEAR = 'rgba(5,6,14,0)';

/** Draws the wall as seen from `pos`, one column of the canvas at a time. */
export function drawWall(
  c: CanvasRenderingContext2D,
  room: Room,
  list: readonly Hung[],
  pos: number,
  scale: number,
  day: boolean,
): void {
  const { width: W, height: H } = c.canvas;
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, W, H);
  const floor = day ? 0.4 : 1; // a pale floor hardly shows them
  for (const [i, h] of list.entries()) {
    const away = offset(i, pos, list.length);
    const start = away * PITCH - 0.5;
    const tube = Math.max(0, 1 - Math.abs(away) * 1.6) * h.light;
    for (let x = 0; x < W; x++) {
      const u = room.along[x]! - start;
      if (u < 0 || u >= 1) continue;
      const tall = room.height * room.near[x]!;
      const top = room.middle - tall / 2 + (1 - h.light) * 40 * scale;
      // a touch wider than a column, so no seams show
      c.globalAlpha = h.light;
      c.drawImage(h.face, Math.min(FACE_W - 1, u * FACE_W), 0, 1, FACE_H, x, top, 1.6, tall);
      if (x % 2 === 0) {
        c.globalAlpha = h.light * floor;
        const from = Math.min(FLOOR_W - 1, u * FLOOR_W);
        c.drawImage(h.floor, from, 0, 1, FLOOR_H, x, top + tall + 9 * scale, 2.1, tall * 0.8);
      }
      if (tube > 0.02) {
        c.globalAlpha = tube;
        c.fillStyle = h.project.accent;
        c.fillRect(x, top + tall, 1.6, 3.5 * scale);
      }
    }
  }
  const edge = Math.min(0.44, room.width / W / 2);
  const far = Math.min(0.49, edge * 1.25);
  const shade = c.createLinearGradient(0, 0, W, 0);
  shade.addColorStop(0, DIM);
  shade.addColorStop(0.5 - far, DIM);
  shade.addColorStop(0.5 - edge, CLEAR);
  shade.addColorStop(0.5 + edge, CLEAR);
  shade.addColorStop(0.5 + far, DIM);
  shade.addColorStop(1, DIM);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = shade;
  c.fillRect(0, 0, W, H);
}
