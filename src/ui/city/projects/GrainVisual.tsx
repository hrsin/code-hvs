import { useEffect, useRef } from 'react';
import { css, hash, mix, readColors } from '@core/city/about/shared/color';
import type { Project } from '@core/city/showcase/content';
import { drawVisual, visualSize } from '@core/city/showcase/lib/faces';

const PITCH = 4.5; // px between grains
const SHADES = 6;
const still = matchMedia('(prefers-reduced-motion: reduce)');

/** A project's moving drawing from its card in the city, made of the page's grain: the brighter the drawing, the larger the grain. */
export function GrainVisual({ project }: { project: Project }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = visualSize(project);

  useEffect(() => {
    const cv = canvas.current!;
    const ctx = cv.getContext('2d')!;
    const c = readColors(cv, {
      quiet: '--grain-quiet',
      deep: '--grain-deep',
      body: '--grain',
      lit: '--grain-lit',
    });
    const shades = Array.from({ length: SHADES }, (_, i) => {
      const t = i / (SHADES - 1);
      return css(t < 0.5 ? mix(c.deep, c.body, t * 2) : mix(c.body, c.lit, (t - 0.5) * 1.5));
    });
    const small = document.createElement('canvas');
    const ink = small.getContext('2d', { willReadFrequently: true })!;
    let w = 0;
    let h = 0;
    let cols = 0;
    let rows = 0;
    let seen = false;
    let raf = 0;
    let last = -1e9;

    const draw = (t: number) => {
      ink.setTransform(1, 0, 0, 1, 0, 0);
      ink.fillStyle = '#000';
      ink.fillRect(0, 0, small.width, small.height);
      drawVisual(ink, project, t, small.width / size.width);
      const px = ink.getImageData(0, 0, small.width, small.height).data;
      const paths = shades.map(() => new Path2D());
      const dust = new Path2D();
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          // the drawing is sampled at twice the grain, so its thin lines aren't lost
          let light = 0;
          for (const k of [0, 1, small.width, small.width + 1]) {
            const i = (y * 2 * small.width + x * 2 + k) * 4;
            light = Math.max(light, px[i], px[i + 1], px[i + 2]);
          }
          const v = light / 255;
          const seed = hash(x, y);
          const cx = (x + 0.5 + (seed - 0.5) * 0.25) * PITCH;
          const cy = (y + 0.5 + (hash(y, x) - 0.5) * 0.25) * PITCH;
          const r = v < 0.12 ? 0.55 : PITCH * (0.2 + 0.3 * Math.sqrt(v));
          const path =
            v < 0.12
              ? dust
              : paths[Math.min(SHADES - 1, Math.floor((v * 0.85 + seed * 0.15) * SHADES))];
          path.moveTo(cx + r, cy);
          path.arc(cx, cy, r, 0, 7);
        }
      }
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = css(c.quiet, 0.55);
      ctx.fill(dust);
      paths.forEach((p, i) => {
        ctx.fillStyle = shades[i];
        ctx.fill(p);
      });
    };
    const frame = (now: number) => {
      raf = seen && !still.matches ? requestAnimationFrame(frame) : 0;
      if (!cols || !rows || now - last < 32) return; // 30 a second is plenty for these
      last = now;
      draw(still.matches ? 6 : now / 1000 + 6);
    };
    const wake = () => {
      if (seen && w && !raf) raf = requestAnimationFrame(frame);
    };
    const resize = new ResizeObserver(() => {
      w = cv.clientWidth;
      h = cv.clientHeight;
      const dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.floor(w / PITCH);
      rows = Math.floor(h / PITCH);
      small.width = cols * 2;
      small.height = rows * 2;
      last = -1e9;
      wake();
    });
    resize.observe(cv);
    const view = new IntersectionObserver((entries) => {
      seen = entries.at(-1)!.isIntersecting;
      wake();
    });
    view.observe(cv);
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      view.disconnect();
    };
    // a project's drawing never changes size
  }, [project]);

  return (
    <canvas
      ref={canvas}
      className="project__visual"
      style={{ aspectRatio: `${size.width} / ${size.height}` }}
      aria-hidden="true"
    />
  );
}
