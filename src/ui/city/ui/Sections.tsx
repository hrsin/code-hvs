import { forwardRef, useRef, useState, type CSSProperties, type ReactNode } from 'react';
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
import { Print, Roll, Scramble, Typed, type PrintHandle } from '../type/Words';
import { Arrived, useArrived } from '../type/effects';
import { ContactForm } from './ContactForm';
import { ProjectDemo } from './ProjectDemo';
import { ProjectPlate } from './ProjectPlate';
import { RoleCards } from './RoleCards';
import { ABOUT, follow, plainClick, PROJECTS_PAGE } from './pages';
import { useEngine, useFlat, useSceneFrame } from './scene';
import { SkillPicks } from './SkillPicks';
import { useWide } from './useWide';
import { Sign } from './sign/Sign';
import { SignAction } from './sign/SignAction';

// The five section panels. Visibility/opacity is driven directly by the engine's frame callback
// (via refs, no React re-render per frame); these components only describe the markup.
// A section's words play when it arrives and reset once it has gone: each asks useArrived().

/** Does the city itself show the words of the slim sections? It runs, and there is room for all its signs. */
const useSlim = () => {
  const wide = useWide();
  return useEngine() !== null && wide;
};

type PanelProps = {
  /** the section's place in SECTION_IDS */
  at: number;
  id: string;
  label: string;
  side?: 'left' | 'right' | 'hero';
  /** false holds the words back */
  ready?: boolean;
  /** only a strip while the city runs, which shows the rest itself */
  slim?: boolean;
  children: ReactNode;
};

const Panel = forwardRef<HTMLElement, PanelProps>(function Panel(
  { at, id, side = 'left', label, ready = true, slim = false, children },
  ref,
) {
  const flat = useFlat();
  const small = useSlim() && slim;
  const [here, setHere] = useState(false);
  useSceneFrame((f) => {
    const o = f.opacities[at];
    if (!here && o > 0.5) setHere(true);
    else if (here && o < 0.01) setHere(false);
  });
  return (
    <section
      ref={ref}
      id={id}
      className={`panel panel--${side} ${small ? 'panel--slim' : ''}`}
      aria-label={label}
    >
      <Arrived.Provider value={(flat || here) && ready}>{children}</Arrived.Provider>
    </section>
  );
});

/** The heading where the city itself says it, larger: only for those who cannot see it. */
const Quiet = ({ title }: { title: string }) => <h2 className="visually-hidden">{title}</h2>;

/** The section's number and its large heading, which stand on the city above the plate. */
function Head({ index, label, title }: { index: string; label: string; title: string }) {
  const on = useArrived();
  return (
    <header className="panel__head">
      <p className="eyebrow">
        <span className="eyebrow__index">{index}</span>
        <span className="eyebrow__rule" />
        <Typed text={label} play={on} pace={38} />
      </p>
      <h2 className="panel__title">
        <Print text={title} play={on} delay={120} />
      </h2>
    </header>
  );
}

/** The section's plate. What is long scrolls inside it; the way on (`action`) stays in sight below. */
function Plate({
  children,
  action,
  region,
}: {
  children: ReactNode;
  action?: ReactNode;
  /** names what scrolls when nothing in it takes the focus, so that the keyboard can reach it */
  region?: string;
}) {
  return (
    <Sign className="panel__sign" data-ui>
      {/* data-scrolls: the wheel moves what is longer than its window, and the city only elsewhere */}
      <div
        className="panel__glass"
        data-scrolls
        {...(region ? { role: 'region', 'aria-label': region, tabIndex: 0 } : {})}
      >
        {children}
      </div>
      {action && <div className="panel__action">{action}</div>}
    </Sign>
  );
}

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

function ContactBody() {
  const email = useRef<PrintHandle>(null);
  return (
    <>
      <p className="panel__lede">{copy.panels.contactLede}</p>
      <a
        className="contact__email"
        href={`mailto:${identity.email}`}
        aria-label={identity.email}
        onPointerEnter={(e) => e.pointerType === 'mouse' && email.current?.again()}
        onFocus={(e) => e.currentTarget.matches(':focus-visible') && email.current?.again()}
      >
        <Scramble ref={email} text={identity.email} />
        <span aria-hidden="true">↗</span>
      </a>
      <ContactForm />
      <div className="links">
        {identity.links.map((l) => (
          <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="link">
            {l.label}
          </a>
        ))}
        <a href="/privacy" className="link">
          Privacy
        </a>
      </div>
    </>
  );
}

export const ContactPanel = forwardRef<HTMLElement>(function ContactPanel(_, ref) {
  return (
    <Panel ref={ref} at={4} id="contact" label="Contact">
      <Head index="04" label="Contact" title={copy.panels.contact} />
      <Plate>
        <ContactBody />
      </Plate>
    </Panel>
  );
});
