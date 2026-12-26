import { forwardRef, useRef } from 'react';
import { copy, projects, type Project } from '@core/city/content';
import { Headline } from '../type/Headline';
import { Print, Roll, type PrintHandle } from '../type/Words';
import { useArrived } from '../type/effects';
import { follow, plainClick, PROJECTS_PAGE } from './pages';
import { Panel, Plate } from './Panel';
import { ProjectDemo } from './ProjectDemo';
import { ProjectPlate } from './ProjectPlate';
import { useEngine, useFlat } from './scene';
import { SignAction } from './sign/SignAction';

function Card({ project: p, index }: { project: Project; index: number }) {
  const on = useArrived();
  const engine = useEngine();
  const title = useRef<PrintHandle>(null);
  const metric = useRef<PrintHandle>(null);
  const play = () => {
    title.current?.again();
    metric.current?.again();
  };
  const href = `/projects/${p.id}`;
  return (
    <li
      className={`card card--${index}`}
      onPointerEnter={(e) => e.pointerType === 'mouse' && play()}
    >
      <div className="card__head">
        <span className="card__kicker">{p.kicker}</span>
        {p.metric && (
          <span className="card__metric">
            <Roll ref={metric} text={p.metric} play={on} />
          </span>
        )}
      </div>
      <h3 className="card__title">
        <a
          href={href}
          onFocus={(e) => e.currentTarget.matches(':focus-visible') && play()}
          onClick={(e) => {
            if (!plainClick(e)) return;
            e.preventDefault();
            follow(href, engine);
          }}
        >
          <Print ref={title} text={p.title} play={on} cell={4} delay={250 + index * 120} />
        </a>
      </h3>
      <p className="card__text">{p.text}</p>
      <div className="tags">
        {p.tags.map((t) => (
          <span key={t} className="tag">
            {t}
          </span>
        ))}
      </div>
    </li>
  );
}

/**
 * The city's panels show the projects, and the page adds the way round them. While the city is being built, the front
 * one at work; without 3D, a card for each.
 */
export const ProjectsPanel = forwardRef<HTMLElement>(function ProjectsPanel(_, ref) {
  const flat = useFlat();
  const engine = useEngine();
  const title = (
    <Headline as="h2" lines={copy.headlines.projects} max={[0.12, 0.075]} act="stack" />
  );
  if (engine && !flat)
    return (
      <Panel ref={ref} at={2} id="projects" label="Projects" slim>
        <ul className="visually-hidden">
          {projects.map((p) => (
            <li key={p.id}>{[p.title, p.text, p.metric].filter(Boolean).join('. ')}</li>
          ))}
        </ul>
        <ProjectPlate title={title} />
      </Panel>
    );
  return (
    <Panel ref={ref} at={2} id="projects" label="Projects" slim>
      <Plate action={<SignAction href={PROJECTS_PAGE} label="All projects" />}>
        {title}
        <div className="panel__more">
          {flat ? (
            <ul className="cards">
              {projects.map((p, i) => (
                <Card key={p.id} project={p} index={i} />
              ))}
            </ul>
          ) : (
            <ProjectDemo />
          )}
        </div>
      </Plate>
    </Panel>
  );
});
