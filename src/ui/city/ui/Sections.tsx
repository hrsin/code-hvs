import { forwardRef, type CSSProperties } from 'react';
import { copy, experience, experienceCard, identity, skills, toolbelt } from '@core/city/content';
import { Figures } from '../type/Figures';
import { Headline } from '../type/Headline';
import { Typed } from '../type/Words';
import { useArrived } from '../type/effects';
import { Panel, Plate } from './Panel';
import { RoleCards } from './RoleCards';
import { RoleNow } from './RoleNow';
import { ABOUT } from './pages';
import { useEngine, useFlat } from './scene';
import { useOffered } from './play/useOffered';
import { SkillPicks } from './SkillPicks';
import { Sign } from './sign/Sign';
import { SignAction } from './sign/SignAction';

// The section panels; Projects and Contact have files of their own. Visibility/opacity is driven directly by the engine's frame callback
// (via refs, no React re-render per frame); these components only describe the markup.
// A section's words play when it arrives and reset once it has gone: each asks useArrived().

/** The car waits beside the first view. Only once there is a city to fly in, and not on phones. */
function FlyKey() {
  const engine = useEngine();
  const offered = useOffered();
  if (!engine || !offered) return null;
  return <SignAction label="Fly the city" onClick={() => engine.fly()} />;
}

/** a word to a line: the name on the gates comes here, word by word (opening/gates.ts) */
const NAME = identity.name.split(' ');

function HeroWords() {
  const flat = useFlat();
  const on = useArrived();
  return (
    <>
      <p className="hero__kicker">
        <span className="dot" />{' '}
        <Typed text={`${identity.brand} · ${identity.location}`} play={on} pace={12} />
      </p>
      <Headline as="h1" lines={NAME} max={[0.2, 0.105]} />
      <div className="hero__rest">
        <p className="hero__role">
          <Typed text={identity.role} play={on} delay={150} pace={8} />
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

export const HeroPanel = forwardRef<HTMLElement>(function HeroPanel(_, ref) {
  return (
    <Panel ref={ref} at={0} id="hero" side="hero" label="Introduction">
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

/** The billboard tells the roles; the page adds a figure from each. Without the city it tells the roles too. */
export const AboutPanel = forwardRef<HTMLElement>(function AboutPanel(_, ref) {
  const flat = useFlat();
  const film = useEngine()?.film;
  return (
    <Panel ref={ref} at={1} id="about" label="Experience" slim>
      <Plate
        {...(flat ? { region: 'Roles' } : {})}
        action={<SignAction href="/experience" label="Full history" />}
      >
        <Headline as="h2" lines={copy.headlines.experience} max={[0.12, 0.075]} />
        {film && !flat && <RoleNow />}
        <Figures />
        {flat && (
          <div className="panel__more">
            {experienceCard === 'cards' ? <RoleCards /> : <Timeline />}
          </div>
        )}
      </Plate>
      {!flat && (
        <div className="visually-hidden">
          <Timeline />
        </div>
      )}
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

const Belt = () =>
  toolbelt.map((t) => (
    <li key={t} className="tag">
      {t}
    </li>
  ));

/** The tree shows the skills; the page adds the way to light one category of them. Without the city it lists them. */
export const SkillsPanel = forwardRef<HTMLElement>(function SkillsPanel(_, ref) {
  const flat = useFlat();
  const title = <Headline as="h2" lines={copy.headlines.skills} max={[0.12, 0.075]} />;
  const more = <SignAction href="/skills" label="All skills" quiet={!flat} />;
  if (flat)
    return (
      <Panel ref={ref} at={3} id="skills" label="Skills" slim>
        <Plate region="Skills and tools" action={more}>
          {title}
          <div className="panel__more">
            <SkillList />
            <ul className="tags tags--belt">
              <Belt />
            </ul>
          </div>
        </Plate>
      </Panel>
    );
  return (
    <Panel ref={ref} at={3} id="skills" label="Skills" slim>
      <Sign className="strip" data-ui>
        {title}
        <div className="skill-signs">
          <SkillPicks />
          {more}
        </div>
      </Sign>
      <div className="visually-hidden">
        <SkillList />
        <ul>
          <Belt />
        </ul>
      </div>
    </Panel>
  );
});
