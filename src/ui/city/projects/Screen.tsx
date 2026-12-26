import { useEffect, useRef, type Ref, useImperativeHandle } from 'react';
import { STILL_AT, paintScreen } from '@core/city/projects/screen';
import type { Project } from '@core/city/showcase/content';
import { still } from '../type/effects';
import './screen.css';

interface Props {
  project: Project;
  /** When its drawing moves: all the time it is in view, while its link is pointed at or focused, or never. */
  run: 'always' | 'pointed' | 'never';
  label?: string;
  className?: string | undefined;
  ref?: Ref<HTMLCanvasElement>;
}

/** One project's screen, flat: its drawing from the city in the project's colour. */
export function Screen({ project, run, label, className = '', ref }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useImperativeHandle(ref, () => canvas.current!);

  useEffect(() => {
    const cv = canvas.current!;
    let raf = 0;
    let last = 0;
    let time = STILL_AT;
    let seen = false;
    let pointed = run === 'always';
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 32) return; // 30 a second is plenty for these
      time += last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      paintScreen(cv, project, time);
    };
    const settle = () => {
      const go = seen && pointed && !still.matches;
      if (go && !raf) raf = requestAnimationFrame(frame);
      if (!go) {
        cancelAnimationFrame(raf);
        raf = last = 0;
      }
    };
    const size = new ResizeObserver(() => {
      const scale = Math.min(2, devicePixelRatio || 1, 1440 / Math.max(1, cv.clientWidth));
      cv.width = Math.round(cv.clientWidth * scale);
      cv.height = Math.round(cv.clientHeight * scale);
      if (cv.width && cv.height) paintScreen(cv, project, time);
    });
    size.observe(cv);
    const view = new IntersectionObserver((entries) => {
      seen = entries.at(-1)!.isIntersecting;
      settle();
    });
    view.observe(cv);
    const link = run === 'pointed' ? cv.closest('a') : null;
    const on = () => {
      pointed = true;
      settle();
    };
    const off = () => {
      pointed = false;
      settle();
    };
    link?.addEventListener('pointerenter', on);
    link?.addEventListener('pointerleave', off);
    link?.addEventListener('focus', on);
    link?.addEventListener('blur', off);
    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      view.disconnect();
      link?.removeEventListener('pointerenter', on);
      link?.removeEventListener('pointerleave', off);
      link?.removeEventListener('focus', on);
      link?.removeEventListener('blur', off);
    };
  }, [project, run]);

  return (
    <canvas
      ref={canvas}
      className={`screen ${className}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    />
  );
}
