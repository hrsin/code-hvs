import type { Visual } from '../contentTypes';
import { clamp01, SCENE_H, SCENES } from './scenes';

/** seconds: the story (shorter than the gallery holds a card), and how long its result stays before it is told again */
const TELL = 2.8;
const REST = 3;

/** How far the story is told after `s` seconds. */
export const toldAt = (s: number) => clamp01((s % (TELL + REST)) / TELL);

/**
 * Plays a project's scene on a canvas, over and over, only while `on(true)`. Under reduced motion it shows the
 * result and stays still.
 */
export function playDemo(
  canvas: HTMLCanvasElement,
  still: boolean,
): { show(type: Visual['type'], accent: string): void; on(yes: boolean): void; stop(): void } {
  const c = canvas.getContext('2d');
  let scene = SCENES.board;
  let accent = '';
  let raf = 0;
  let began = 0;
  let running = false;

  const draw = (k: number) => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!c || !w || !h || !accent) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const [pw, ph] = [Math.round(w * dpr), Math.round(h * dpr)];
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    const s = ph / SCENE_H;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.clearRect(0, 0, pw, ph);
    c.setTransform(s, 0, 0, s, 0, 0);
    scene({ c, w: pw / s, accent, ink: getComputedStyle(canvas).color }, k);
  };
  const frame = (now: number) => {
    began ||= now;
    draw(toldAt((now - began) / 1000));
    raf = requestAnimationFrame(frame);
  };
  const again = () => {
    cancelAnimationFrame(raf);
    began = 0;
    if (still) draw(1);
    else if (running) raf = requestAnimationFrame(frame);
  };
  const resize = new ResizeObserver(() => still && draw(1));
  resize.observe(canvas);

  return {
    show(type, colour) {
      scene = SCENES[type];
      accent = colour;
      again();
    },
    on(yes) {
      if (yes === running) return;
      running = yes;
      again();
    },
    stop() {
      cancelAnimationFrame(raf);
      resize.disconnect();
    },
  };
}
