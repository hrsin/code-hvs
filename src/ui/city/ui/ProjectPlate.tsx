import { useEffect, useRef, useState } from 'react';
import { projects } from '@core/city/content';
import { EDGE, platePlace } from '@core/city/place';
import { PROJECTS } from '@core/city/showcase/content';
import { PROJECTS_PAGE } from './pages';
import { useEngine } from './scene';
import { Sign } from './sign/Sign';
import { SignAction } from './sign/SignAction';
import { useFront } from './useFront';
import { pageView, usePlace } from './usePlace';
import { useWide } from './useWide';
import './ProjectPlate.css';

/** px along the right edge: the menu's tab, and beside it the buttons that fly and photograph the city */
const TAKEN = 176;

/**
 * Under the city's front panel, which says what the project is: which of them it is, the others, and the way to its
 * page. It takes that project's colour. It and the panels follow each other.
 */
export function ProjectPlate() {
  const engine = useEngine();
  const wide = useWide();
  const at = useFront();
  const plate = useRef<HTMLDivElement>(null);
  const size = useRef({ w: 0, h: 0 });
  useEffect(() => {
    const el = plate.current!;
    const ro = new ResizeObserver(
      () => void (size.current = { w: el.offsetWidth, h: el.offsetHeight }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  usePlace(plate, 2, (spot, el) => {
    if (!size.current.w) return;
    const { left, top } = platePlace(spot, size.current, {
      ...pageView(),
      tab: wide ? TAKEN : EDGE,
    });
    el.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
  });

  // Said aloud after a press here, and not each time the panels move on by themselves.
  const asked = useRef(false);
  const [said, setSaid] = useState('');
  const p = projects[at]!;
  useEffect(() => {
    if (!asked.current) return;
    asked.current = false;
    setSaid([p.title, p.text, p.metric].filter(Boolean).join('. '));
  }, [p]);
  const step = (by: number) => {
    asked.current = true;
    engine?.projects.step(by);
  };

  return (
    <Sign
      ref={plate}
      className="project-plate"
      tone={PROJECTS[at]!.accent}
      data-project={p.id}
      data-ui
    >
      <div className="project-plate__turn" role="group" aria-label="Choose a project">
        <SignAction label="‹" name="Previous project" onClick={() => step(-1)} />
        <span className="project-plate__count">
          {at + 1} of {projects.length}
        </span>
        <SignAction label="›" name="Next project" onClick={() => step(1)} />
      </div>
      <SignAction
        href={`/projects/${p.id}`}
        label="Open project"
        name={`Open project: ${p.title}`}
      />
      <SignAction href={PROJECTS_PAGE} label="All projects" quiet />
      <p className="visually-hidden" role="status">
        {said}
      </p>
    </Sign>
  );
}
