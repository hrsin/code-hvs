import { Fragment, useLayoutEffect, useRef } from 'react';
import { flightLines } from '@core/city/content';
import { FLIGHT_WINDOWS } from '@core/city/engine/timeline';
import { useSceneFrame } from '../ui/scene';
import { clamp01, fill, ramp, still } from './effects';
import './flightLines.css';

/**
 * One large line for each flight between sections. Scrolling lights it word by word, it leans with the speed, and it
 * stays out of the way when the camera is only rushing past (a jump from the rail or the menu).
 * The words repeat what the sections say, so screen readers skip them.
 */
export function FlightLines() {
  const lines = useRef<(HTMLParagraphElement | null)[]>([]);
  const words = useRef<HTMLElement[][]>([]);
  const was = useRef({ T: 0, at: 0, speed: 0 });

  useLayoutEffect(() => {
    words.current = lines.current.map((l) => [...l!.querySelectorAll<HTMLElement>('span')]);
  }, []);

  useSceneFrame((f) => {
    const now = performance.now();
    const w = was.current;
    const dt = Math.min(0.1, Math.max(0.001, (now - w.at) / 1000));
    w.speed += ((f.T - w.T) / dt - w.speed) * Math.min(1, dt * 9); // screens a second
    w.T = f.T;
    w.at = now;
    // after a jump the page is already there while the camera is still on its way
    const behind = Math.abs(scrollY / innerHeight - f.T);
    const calm = (1 - ramp(3.5, 6, Math.abs(w.speed))) * (1 - ramp(1, 1.7, behind));
    FLIGHT_WINDOWS.forEach((win, i) => {
      const el = lines.current[i];
      if (!el) return;
      const t = f.T - win.start;
      const length = win.end - win.start;
      const o = ramp(0.22, 0.5, t) * (1 - ramp(length - 0.62, length - 0.34, t)) * calm;
      const hide = o < 0.005;
      if (hide !== (el.style.visibility === 'hidden'))
        el.style.visibility = hide ? 'hidden' : 'visible';
      if (hide) return;
      el.style.opacity = o.toFixed(3);
      if (still.matches) return;
      fill(words.current[i], clamp01((t - 0.4) / (length - 1.15)), 0.16);
      const lean = Math.max(-12, Math.min(12, w.speed * -4));
      el.style.transform = `translateX(${((0.5 - t / length) * 7).toFixed(2)}vw) skewX(${lean.toFixed(2)}deg)`;
    });
  });

  return (
    <div className="flights" aria-hidden="true">
      {flightLines.map((text, i) => (
        <p
          key={text}
          ref={(el) => void (lines.current[i] = el)}
          className="flights__line"
          style={{ visibility: 'hidden' }}
        >
          {text.split(' ').map((w, j) => (
            <Fragment key={j}>
              {j > 0 && ' '}
              <span>{w}</span>
            </Fragment>
          ))}
        </p>
      ))}
    </div>
  );
}
