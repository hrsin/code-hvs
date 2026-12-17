import type { Project } from '../showcase/content';
import { STILL_AT, paintScreen } from './screen';

/** A screen's own pixels, and its reflection's: that one is blurred, so few are enough. */
export const FACE_W = 960;
export const FACE_H = 600;
export const FLOOR_W = 240;
export const FLOOR_H = 150;

/** One project's screen on the wall. */
export interface Hung {
  project: Project;
  face: HTMLCanvasElement;
  floor: HTMLCanvasElement;
  /** 0 off … 1 on */
  light: number;
  /** Seconds its drawing has run. */
  time: number;
}

const sheet = (width: number, height: number) =>
  Object.assign(document.createElement('canvas'), { width, height });

/** Paints the screen as it is now, and its reflection: upside down, soft, and gone a little way out. */
export function refresh(h: Hung): void {
  paintScreen(h.face, h.project, STILL_AT + h.time);
  const c = h.floor.getContext('2d')!;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, FLOOR_W, FLOOR_H);
  c.save();
  c.translate(0, FLOOR_H);
  c.scale(1, -1);
  c.filter = 'blur(3px)';
  c.drawImage(h.face, 0, 0, FLOOR_W, FLOOR_H);
  c.restore();
  const fade = c.createLinearGradient(0, 0, 0, 110);
  fade.addColorStop(0, 'rgba(0,0,0,0.42)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = fade;
  c.fillRect(0, 0, FLOOR_W, FLOOR_H);
}

export function hang(project: Project): Hung {
  const h: Hung = {
    project,
    face: sheet(FACE_W, FACE_H),
    floor: sheet(FLOOR_W, FLOOR_H),
    light: 0,
    time: 0,
  };
  refresh(h);
  return h;
}
