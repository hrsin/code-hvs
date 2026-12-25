import { forwardRef, useRef, type CSSProperties } from 'react';
import {
  copy,
  experience,
  experienceCard,
  identity,
  projects,
  skills,
  toolbelt,
  type Project,
} from '@core/city/content';
import { HeroName } from '../type/HeroName';
import { Print, Roll, Typed, type PrintHandle } from '../type/Words';
import { useArrived } from '../type/effects';
import { Head, Panel, Plate, Quiet, useSlim } from './Panel';
import { ProjectDemo } from './ProjectDemo';
import { ProjectPlate } from './ProjectPlate';
import { RoleCards } from './RoleCards';
import { ABOUT, follow, plainClick, PROJECTS_PAGE } from './pages';
import { useEngine, useFlat } from './scene';
import { SkillPicks } from './SkillPicks';
import { Sign } from './sign/Sign';
import { SignAction } from './sign/SignAction';

// The five section panels. Visibility/opacity is driven directly by the engine's frame callback
// (via refs, no React re-render per frame); these components only describe the markup.
// A section's words play when it arrives and reset once it has gone: each asks useArrived().

/** The car waits beside the first view. Only once there is a city to fly in. */
function FlyKey() {
  const engine = useEngine();
  if (!engine) return null;
  return <SignAction label="Fly the city" onClick={() => engine.fly()} />;
}

function HeroWords() {
  const flat = useFlat();
  const on = useArrived();
  return (
    <>
      <p className="hero__kicker">
        <span className="dot" /> <Typed text={identity.location} play={on} delay={200} pace={40} />
      </p>
      <HeroName name={identity.name} play={on} />
      <div className="hero__rest">
        <p className="hero__role">
          <Typed text={identity.role} play={on} delay={1150} pace={15} />
        </p>
        <p className="hero__tagline">{identity.tagline}</p>
        <div className="hero__action" data-ui>
          <SignAction href={ABOUT} label="About me" />
          <FlyKey />
        </div>
        <div className="hero__scroll">
          <span className="hero__scroll-line" />
          {flat ? 'Scroll to read on' : 'Scroll to descend into the district'}
        </div>
      </div>
    </>
  );
}

export const HeroPanel = forwardRef<HTMLElement, { ready: boolean }>(function HeroPanel(
  { ready },
  ref,
) {
  return (
    <Panel ref={ref} at={0} id="hero" side="hero" label="Introduction" ready={ready}>
      <HeroWords />
    </Panel>
  );
});

/** Every role at once, newest first, on one lit rail: when, what, where, in a line, and with what. */
function Timeline() {
  return (
    <ol className="timeline">
      {experience.map((r, i) => (
        <li key={r.anchor} className="timeline__item" style={{ '--i': i } as CSSProperties}>
          <p className="timeline__when">{r.when}</p>
          <h3 className="timeline__title">{r.title}</h3>
          <p className="timeline__org">{r.org}</p>
          <p className="timeline__text">{r.text}</p>
          <ul className="timeline__tags" aria-label="Skills">
            {r.tags.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

/** The billboard tells the roles where it fits; elsewhere the page does. */
export const AboutPanel = forwardRef<HTMLElement>(function AboutPanel(_, ref) {
  const slim = useSlim();
  const engine = useEngine();
  const more = <SignAction href="/experience" label="Full history" />;
  if (slim)
    return (
      <Panel ref={ref} at={1} id="about" label="Experience" slim>
        <Sign className="say" data-ui>
          <h2 className="say__words">{copy.panels.experience}</h2>
          {more}
        </Sign>
        <div className="visually-hidden">
          <Timeline />
        </div>
      </Panel>
    );
  return (
    <Panel ref={ref} at={1} id="about" label="Experience" slim>
      {engine ? (
        <Quiet title={copy.panels.experience} />
      ) : (
        <Head index="01" label="Experience" title={copy.panels.experience} />
      )}
      <Plate region="Roles" action={more}>
        {experienceCard === 'cards' ? <RoleCards /> : <Timeline />}
      </Plate>
    </Panel>
  );
});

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
  if (engine && !flat)
    return (
      <Panel ref={ref} at={2} id="projects" label="Projects">
        <Quiet title={copy.panels.projects} />
        <ul className="visually-hidden">
          {projects.map((p) => (
            <li key={p.id}>{[p.title, p.text, p.metric].filter(Boolean).join('. ')}</li>
          ))}
        </ul>
        <ProjectPlate />
      </Panel>
    );
  return (
    <Panel ref={ref} at={2} id="projects" label="Projects">
      <Head index="02" label="Projects" title={copy.panels.projects} />
      <Plate action={<SignAction href={PROJECTS_PAGE} label="All projects" />}>
        {flat ? (
          <ul className="cards">
            {projects.map((p, i) => (
              <Card key={p.id} project={p} index={i} />
            ))}
          </ul>
        ) : (
          <ProjectDemo />
        )}
      </Plate>
    </Panel>
  );
});

function SkillList() {
  let n = 0; // the names come in one after another, group by group
  return (
    <div className="skills" data-on={useArrived()}>
      {skills.map((g) => (
        <div key={g.title} className="skill-group">
          <h3 className="skill-group__title">{g.title}</h3>
          <ul className="skill-group__names">
            {g.items.map((it) => (
              <li key={it.name} style={{ '--n': n++ } as CSSProperties}>
                {it.name}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** The tree shows the skills where it fits; elsewhere the page lists them too. */
export const SkillsPanel = forwardRef<HTMLElement>(function SkillsPanel(_, ref) {
  const slim = useSlim();
  const engine = useEngine();
  const more = <SignAction href="/skills" label="All skills" />;
  if (slim)
    return (
      <Panel ref={ref} at={3} id="skills" side="right" label="Skills" slim>
        <Quiet title={copy.panels.skills} />
        <div className="skill-signs" data-ui>
          <SkillPicks />
          {more}
        </div>
        <div className="visually-hidden">
          <SkillList />
          <ul>
            {toolbelt.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </Panel>
    );
  return (
    <Panel ref={ref} at={3} id="skills" side="right" label="Skills" slim>
      {engine ? (
        <Quiet title={copy.panels.skills} />
      ) : (
        <Head index="03" label="Skills" title={copy.panels.skills} />
      )}
      <Plate region="Skills and tools" action={more}>
        <SkillPicks />
        <SkillList />
        <div className="tags tags--belt">
          {toolbelt.map((t) => (
            <span key={t} className="tag">
              {t}
            </span>
          ))}
        </div>
      </Plate>
    </Panel>
  );
});
