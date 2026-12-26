import { H, W } from './brushes';
import { POSTERS } from './posters';

export const CELLS: readonly [number, number] = [4, 2];

export function posters(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W * CELLS[0];
  c.height = H * CELLS[1];
  const q = c.getContext('2d')!;
  POSTERS.forEach((draw, i) => {
    q.save();
    q.translate((i % CELLS[0]) * W, Math.floor(i / CELLS[0]) * H);
    q.beginPath();
    q.rect(0, 0, W, H);
    q.clip();
    draw(q);
    q.restore();
  });
  return c;
}

export const COUNT = POSTERS.length;
