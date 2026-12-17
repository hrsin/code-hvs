import type { Project } from '../showcase/content';
import { drawVisual, rgba, visualSize } from '../showcase/lib/faces';

/** Dark by day too, like every screen in the city. */
const GLASS = '#05060e';
/** The moment a drawing that holds still is shown at: each of them has something on by then. */
export const STILL_AT = 6;

let ink: HTMLCanvasElement | undefined;

/** A project's drawing from its card in the city, in the project's colour, filling `cv`. `t` is in seconds. */
export function paintScreen(cv: HTMLCanvasElement, project: Project, t: number): void {
  const c = cv.getContext('2d')!;
  const { width: w, height: h } = cv;
  const size = visualSize(project);
  const k = Math.min((w * 0.94) / size.width, (h * 0.94) / size.height);
  // drawn apart first: the drawings clear and clip as they like
  ink ??= document.createElement('canvas');
  ink.width = Math.round(size.width * k);
  ink.height = Math.round(size.height * k);
  drawVisual(ink.getContext('2d')!, project, t, k, project.accent);

  c.fillStyle = GLASS;
  c.fillRect(0, 0, w, h);
  const haze = c.createRadialGradient(w / 2, h, 0, w / 2, h, w * 0.7);
  haze.addColorStop(0, rgba(project.accent, 0.25));
  haze.addColorStop(1, rgba(project.accent, 0));
  c.fillStyle = haze;
  c.fillRect(0, 0, w, h);
  c.drawImage(ink, (w - ink.width) / 2, (h - ink.height) / 2);
  c.strokeStyle = rgba(project.accent, 0.4);
  c.lineWidth = 5;
  c.strokeRect(0, 0, w, h);
}
