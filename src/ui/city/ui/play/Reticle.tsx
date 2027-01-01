import { useRef } from 'react';
import { usePlayFrame } from './store';

/** Share of the way from the middle at which the line to the pointer shows in full. */
const PLAIN = 0.6;

/** Where the mouse points: a ring in the middle, inside which the car flies straight, and a dot in the pointer's place with a thin line between them. */
export function Reticle() {
  const root = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const dot = useRef<HTMLSpanElement>(null);

  usePlayFrame(({ aim }) => {
    if (!aim || !root.current || !ring.current || !line.current || !dot.current) return;
    const far = Math.hypot(aim.x, aim.y);
    const out = Math.max(0, far - aim.rest);
    root.current.style.opacity = aim.grip.toFixed(2);
    ring.current.style.width = `${2 * aim.rest}px`;
    dot.current.style.translate = `${aim.x}px ${aim.y}px`;
    line.current.style.transform = `rotate(${Math.atan2(aim.y, aim.x)}rad) translateX(${aim.rest}px) scaleX(${out})`;
    line.current.style.opacity = Math.min(1, out / (innerHeight * 0.4 * PLAIN)).toFixed(2);
  });

  return (
    <div ref={root} className="reticle" aria-hidden="true" style={{ opacity: 0 }}>
      <span ref={ring} className="reticle__ring" />
      <span ref={line} className="reticle__line" />
      <span ref={dot} className="reticle__dot" />
    </div>
  );
}
