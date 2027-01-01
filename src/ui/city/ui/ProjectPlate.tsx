import { useEffect, useRef, useState, type ReactNode } from 'react';
import { projects } from '@core/city/content';
import { PROJECTS_PAGE } from './pages';
import { useEngine } from './scene';
import { Sign } from './sign/Sign';
import { SignAction } from './sign/SignAction';
import { useFront } from './useFront';
import { usePlace } from './usePlace';
import './ProjectPlate.css';

/** ms within which a panel that comes to the front was asked for; left alone, they turn after 9 s */
const ASKED = 8000;

/**
 * Beside the city's panels, which say what the projects are: which of them stands in front, the others, and the way to
 * its page. It and the panels follow each other.
 */
export function ProjectPlate({ title }: { title: ReactNode }) {
  const engine = useEngine();
  const at = useFront();
  const plate = useRef<HTMLDivElement>(null);
  usePlace(plate, 2, (_, el) => {
    // in use, it holds the panels: the link must not change under a hand that is about to press it
    if (el.matches(':hover, :focus-within')) engine?.projects.step(0);
  });

  // Said aloud when the visitor turns them, here or with the arrow keys, and not when they move on by themselves.
  const asked = useRef(-Infinity);
  const [said, setSaid] = useState('');
  const p = projects[at]!;
  useEffect(() => {
    if (performance.now() - asked.current > ASKED) return;
    setSaid([p.title, p.text, p.metric].filter(Boolean).join('. '));
  }, [p]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') asked.current = performance.now();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  const step = (by: number) => {
    asked.current = performance.now();
    engine?.projects.step(by);
  };

  return (
    <Sign ref={plate} className="project-plate" data-project={p.id} data-ui>
      {title}
      <div className="project-plate__turn" role="group" aria-label="Choose a project">
        <SignAction label="‹" name="Previous project" onClick={() => step(-1)} />
        <SignAction label="›" name="Next project" onClick={() => step(1)} />
        <p className="project-plate__name">{p.title}</p>
        <span className="project-plate__count">
          {at + 1} of {projects.length}
        </span>
      </div>
      {/* the panels in a film stay as they were recorded: what this one is, is said here */}
      {engine?.film && (
        <p className="project-plate__text">
          {p.text}
          {p.metric && <b>{p.metric}</b>}
        </p>
      )}
      <div className="project-plate__go">
        <SignAction
          href={`/projects/${p.id}`}
          label="Open project"
          name={`Open project: ${p.title}`}
        />
        <SignAction href={PROJECTS_PAGE} label="All projects" quiet />
      </div>
      <p className="visually-hidden" role="status">
        {said}
      </p>
    </Sign>
  );
}
