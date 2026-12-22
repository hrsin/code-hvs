import { useEffect, useRef, useState } from 'react';
import { playDemo } from '@core/city/demo/run';
import { projects } from '@core/city/content';
import { PROJECTS } from '@core/city/showcase/content';
import { Print, Roll } from '../type/Words';
import { still, useArrived } from '../type/effects';
import { follow, plainClick } from './pages';
import { useEngine } from './scene';
import './ProjectDemo.css';

/**
 * What the project at the front of the 3D gallery does, as a small moving drawing. The gallery and this follow each
 * other: turning it changes the drawing, and the numbers here turn it.
 */
export function ProjectDemo() {
  const on = useArrived();
  const engine = useEngine();
  const api = engine?.showcase ?? null;
  const screen = useRef<HTMLCanvasElement>(null);
  const player = useRef<ReturnType<typeof playDemo> | null>(null);
  const [front, setFront] = useState(0);
  // the one asked for: the gallery passes others on its way there, and before it is built there is only this
  const [asked, setAsked] = useState<number | null>(null);
  if (api && asked === front) setAsked(null);
  const at = asked ?? front;

  useEffect(() => {
    if (!api) return;
    const sync = () => setFront(api.carousel.centre());
    sync();
    return api.listen(sync);
  }, [api]);

  useEffect(() => {
    const p = playDemo(screen.current!, still.matches);
    player.current = p;
    return () => p.stop();
  }, []);
  const { visual, accent, demo, tagline } = PROJECTS[at]!;
  useEffect(() => player.current?.show(visual.type, accent), [visual.type, accent]);
  useEffect(() => player.current?.on(on), [on]);

  const p = projects[at]!;
  const href = `/projects/${p.id}`;
  return (
    <div className="demo">
      <div className="demo__head">
        <h3 className="demo__title">
          <a
            href={href}
            onClick={(e) => {
              if (!plainClick(e)) return;
              e.preventDefault();
              follow(href, engine);
            }}
          >
            <Print key={p.id} text={p.title} play={on} cell={4} />
          </a>
        </h3>
        {p.metric && (
          <p className="demo__metric">
            <Roll key={p.id} text={p.metric} play={on} />
          </p>
        )}
      </div>
      <canvas ref={screen} className="demo__screen" aria-hidden="true" />
      <p className="demo__text">{demo ?? tagline}</p>
      <div className="demo__pick" role="group" aria-label="Choose a project">
        {projects.map((q, i) => (
          <button
            key={q.id}
            type="button"
            className="demo__key"
            aria-label={q.title}
            aria-pressed={i === at}
            onClick={() => {
              setAsked(i);
              api?.carousel.goToIndex(i);
            }}
          >
            {i + 1}
          </button>
        ))}
      </div>
    </div>
  );
}
