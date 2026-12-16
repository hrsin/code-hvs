import { CityPage } from '../about/shared/CityPage';
import type { EngineHandle } from '@core/city/engine/Engine';
import { copy } from '@core/city/content';
import { PROJECTS } from '@core/city/showcase/content';
import { Action } from '../ui/Action';
import { ABOUT } from '../ui/pages';
import { Drift, Gather, Rise, Soft } from '../type/PageWords';
import { useDay } from '../ui/theme';
import { GrainVisual } from './GrainVisual';
import './ProjectsPage.css';

const words = copy.projectsPage;

/** Every project, each with its drawing from the city's cards and the way to its own page. */
export function ProjectsPage({ engine, ready }: { engine: EngineHandle | null; ready: boolean }) {
  const theme = useDay() ? 'day' : 'night';
  return (
    <CityPage id="projects" label="Projects" engine={engine} ready={ready}>
      <section className="about__section projects__intro">
        <Rise as="h1" text={words.title} />
        <Soft text={words.text} />
      </section>
      <section className="about__section projects__list" aria-label="All projects">
        {PROJECTS.map((p) => (
          <article key={p.slug} className="project">
            <Drift text={p.detail.title} />
            <div className="about__plate project__plate">
              <div className="project__words">
                <Soft text={p.tagline} />
                {p.stat && (
                  <p className="project__stat">
                    <Gather
                      text={`${p.stat.prefix ?? ''}${p.stat.value.toFixed(p.stat.decimals)}${p.stat.suffix ?? ''}`}
                    />{' '}
                    {p.stat.label}
                  </p>
                )}
                <p className="project__stack">
                  Built with {new Intl.ListFormat('en-GB').format(p.detail.stack)}.
                </p>
                <a className="project__link" href={`/projects/${p.slug}`}>
                  Open {p.name}
                </a>
              </div>
              <GrainVisual key={theme} project={p} />
            </div>
          </article>
        ))}
      </section>
      <section className="about__section about__contact projects__more">
        <Rise text="Want to know who built them?" />
        <Action look="liquid" href={ABOUT} label="Get to know me" done="Come on in" />
      </section>
    </CityPage>
  );
}
