import { forwardRef, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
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
import { draggable } from '@core/city/card/drag';
import { Arrived, still, useArrived } from '../type/effects';
import { MatrixAction } from './MatrixAction';
import { ContactForm } from './ContactForm';
import { Beam } from './Beam';
import { ProjectDemo } from './ProjectDemo';
import { RoleCards } from './RoleCards';
import { ABOUT, follow, plainClick, PROJECTS_PAGE } from './pages';
import { useEngine, useFlat, useSceneFrame } from './scene';
import { SkillPicks } from './SkillPicks';
import { useWide } from './useWide';
import { MatrixKey } from './MatrixKey';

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

/** The section's number and its large heading, which stand on the city above the glass. */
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

/** The section's card. It can be dragged aside, and is back in its place the next time the section arrives. */
function Glass({ children }: { children: ReactNode }) {
  const flat = useFlat();
  const on = useArrived();
  const card = useRef<HTMLDivElement>(null);
  const grip = useRef<HTMLSpanElement>(null);
  const drag = useRef<ReturnType<typeof draggable> | null>(null);
  useEffect(() => {
    if (flat || still.matches) return;
    drag.current = draggable(card.current!, grip.current!);
    return () => drag.current?.stop();
  }, [flat]);
  useEffect(() => {
    if (!on) drag.current?.home();
  }, [on]);
  return (
    // data-scrolls: the wheel moves a card longer than its window, and the city only elsewhere
    <div ref={card} className="panel__glass" data-ui data-scrolls>
      <Beam />
      <span ref={grip} className="grip" aria-hidden="true" />
      {children}
    </div>
  );
}

/** The car waits beside the first view. Only once there is a city to fly in. */
function FlyKey() {
  const engine = useEngine();
  if (!engine) return null;
  return (
    <button
      type="button"
      className="keyed action"
      aria-label="Fly the city"
      onClick={() => engine.fly()}
    >
      <MatrixKey label="Fly the city" />
    </button>
  );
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
          <MatrixAction href={ABOUT} label="About me" />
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

/** With the city running, its own signs show these words: here they are only for those who cannot see them. */
function Told({
  children,
  href,
  label,
  extra,
}: {
  children: ReactNode;
  href: string;
  label: string;
  extra?: ReactNode;
}) {
  return (
    <>
      {extra}
      <div className="visually-hidden">{children}</div>
      <div className="panel__more" data-ui>
        <MatrixAction href={href} label={label} />
      </div>
    </>
  );
}

export const AboutPanel = forwardRef<HTMLElement>(function AboutPanel(_, ref) {
  return (
    <Panel ref={ref} at={1} id="about" label="Experience" slim>
      <Head index="01" label="Experience" title={copy.panels.experience} />
      {useSlim() ? (
        <Told href="/experience" label="Experience">
          <Timeline />
        </Told>
      ) : experienceCard === 'cards' ? (
        <RoleCards />
      ) : (
        <Glass>
          <Timeline />
          <div className="panel__action">
            <MatrixAction href={'/experience'} label="Experience" />
          </div>
        </Glass>
      )}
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

/** Beside the 3D gallery, which already shows every card: the front one at work. Without 3D: the cards themselves. */
export const ProjectsPanel = forwardRef<HTMLElement>(function ProjectsPanel(_, ref) {
  const flat = useFlat();
  return (
    <Panel ref={ref} at={2} id="projects" label="Projects">
      <Head index="02" label="Projects" title={copy.panels.projects} />
      <Glass>
        {flat ? (
          <ul className="cards">
            {projects.map((p, i) => (
              <Card key={p.id} project={p} index={i} />
            ))}
          </ul>
        ) : (
          <ProjectDemo />
        )}
        <div className="panel__action">
          <MatrixAction href={PROJECTS_PAGE} label="Projects" />
        </div>
      </Glass>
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

export const SkillsPanel = forwardRef<HTMLElement>(function SkillsPanel(_, ref) {
  return (
    <Panel ref={ref} at={3} id="skills" side="right" label="Skills" slim>
      <Head index="03" label="Skills" title={copy.panels.skills} />
      {useSlim() ? (
        <Told href="/skills" label="Skills" extra={<SkillPicks />}>
          <SkillList />
          <ul>
            {toolbelt.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </Told>
      ) : (
        <Glass>
          <SkillPicks />
          <SkillList />
          <div className="tags tags--belt">
            {toolbelt.map((t) => (
              <span key={t} className="tag">
                {t}
              </span>
            ))}
          </div>
          <div className="panel__action">
            <MatrixAction href={'/skills'} label="Skills" />
          </div>
        </Glass>
      )}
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
      <Glass>
        <ContactBody />
      </Glass>
    </Panel>
  );
});
