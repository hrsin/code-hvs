import { useState, type MouseEvent } from 'react';
import type { EngineHandle } from '@core/city/engine/Engine';
import { copy } from '@core/city/content';
import { fields, inField, memory, openFrom, type View } from '@core/city/projects/memory';
import { PROJECTS } from '@core/city/showcase/content';
import { CityPage } from '../about/shared/CityPage';
import { Rise, Soft } from '../type/PageWords';
import { SignAction } from '../ui/sign/SignAction';
import { ABOUT, plainClick } from '../ui/pages';
import { Grid } from './Grid';
import { WallView } from './WallView';
import './ProjectsPage.css';

const words = copy.projectsPage;
const FIELDS = fields(PROJECTS);
const VIEWS: [View, string][] = [
  ['wall', 'Wall'],
  ['grid', 'Grid'],
];

/** Every project: on a curved wall of screens to move along, or in a grid, all of them or one field's. */
export function ProjectsPage({ engine, ready }: { engine: EngineHandle | null; ready: boolean }) {
  const [view, setView] = useState(memory.view);
  const [field, setField] = useState(memory.field);
  const shown = inField(PROJECTS, field);

  // a project opened from its picture grows out of it
  const leave = (e: MouseEvent) => {
    const picture = (e.target as Element).closest('a[href^="/projects/"]')?.querySelector('canvas');
    if (picture && plainClick(e)) openFrom(picture.getBoundingClientRect());
  };

  return (
    <CityPage id="projects" label="Projects" engine={engine} ready={ready}>
      <div className="works" data-view={view} onClickCapture={leave}>
        <div className="works__top about__section">
          <div className="works__intro">
            <Rise as="h1" text={words.title} />
            <Soft text={words.text} />
          </div>
          <div className="works__controls">
            <fieldset className="works__fields">
              <legend className="visually-hidden">Show</legend>
              {FIELDS.map(({ name, count }) => (
                <label key={name}>
                  <input
                    type="radio"
                    name="works-field"
                    checked={field === name}
                    onChange={() => setField((memory.field = name))}
                  />
                  <span className="sign-action">
                    {name} <small>{count}</small>
                  </span>
                </label>
              ))}
            </fieldset>
            <fieldset className="works__views">
              <legend className="visually-hidden">View</legend>
              {VIEWS.map(([id, label]) => (
                <label key={id}>
                  <input
                    type="radio"
                    name="works-view"
                    checked={view === id}
                    onChange={() => setView((memory.view = id))}
                  />
                  <span className="sign-action">{label}</span>
                </label>
              ))}
            </fieldset>
          </div>
        </div>
        {view === 'wall' ? <WallView shown={shown} /> : <Grid shown={shown} />}
      </div>
      <section className="about__section about__contact works__more">
        <Rise text="Want to know who built them?" />
        <SignAction href={ABOUT} label="Get to know me" />
      </section>
    </CityPage>
  );
}
