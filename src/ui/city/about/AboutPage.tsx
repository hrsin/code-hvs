import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { awards, education, identity, stats, type Credit } from '@core/city/content';
import type { EngineHandle } from '@core/city/engine/Engine';
import { Action } from '../ui/Action';
import { CONTACT, isSiteLink } from '../ui/pages';
import { useDay } from '../ui/theme';
import {
  activity,
  contact,
  experienceTitle,
  goodToKnow,
  intro,
  strengths,
} from '@core/city/about/content';
import { groups } from '@core/city/about/helix/content';
import { homeLabel, pins, steps } from '@core/city/about/map/content';
import data from '@content/site/activity.json';
import { Roles } from './Roles';
import { useActivity } from './pulse/useActivity';
import { CityPage } from './shared/CityPage';
import { Gather, Rise, Soft, Statement } from '../type/PageWords';

const HomeMap = lazy(() => import('./map/HomeMap').then((m) => ({ default: m.HomeMap })));
const SkillStrands = lazy(() =>
  import('./helix/SkillStrands').then((m) => ({ default: m.SkillStrands })),
);
const Pulse = lazy(() => import('./pulse/Pulse').then((m) => ({ default: m.Pulse })));

const contributions = data.days.reduce((sum, d) => sum + d.github, 0).toLocaleString('en-US');
const date = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
/** The words over the chart follow what it shows: hours once any are recorded, else GitHub. */
const wordsFor = (hasHours: boolean) =>
  hasHours
    ? activity.hours
    : {
        title: activity.github.title,
        text: activity.github.text(
          contributions,
          date(data.from, { month: 'long', year: 'numeric' }),
        ),
      };

/** If a live part fails to load or start, the words around it stay. */
class Contained extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Holds its place in the page, and mounts what is inside once it is about a screen away. */
function Near({ className, children }: { className: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        setNear(true);
        io.disconnect();
      },
      { root: box.current!.closest('.about'), rootMargin: '100% 0px' },
    );
    io.observe(box.current!);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={box} className={className}>
      {near && (
        <Contained>
          <Suspense fallback={null}>{children}</Suspense>
        </Contained>
      )}
    </div>
  );
}

function Credits({ id, title, rows }: { id: string; title: string; rows: Credit[] }) {
  return (
    <div id={id}>
      <h3 className="about__label">{title}</h3>
      <ul className="about__credits">
        {rows.map((r) => (
          <li key={r.title}>
            <h4>{r.title}</h4>
            <p className="about__when">{r.when}</p>
            <p>{r.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

const external = (href: string) =>
  isSiteLink(href) ? {} : { target: '_blank', rel: 'noreferrer' };

/** Who I am, where I'm based, what I've done, what I'm good at, and what each kind of reader should know. */
export function AboutPage({
  engine,
  ready,
  section,
}: {
  engine: EngineHandle | null;
  ready: boolean;
  section?: string | undefined;
}) {
  const day = useDay();
  const theme = day ? 'day' : 'night'; // a key for what reads its colours once, when it is built
  const live = useActivity();
  const words = wordsFor(live.hours.length > 0);
  const updated = date(live.to, { day: 'numeric', month: 'long', year: 'numeric' });
  // the chart and the moving heading are rebuilt when recorded hours arrive
  const liveKey = `${live.to}|${live.categories.map((c) => c.id).join(',')}`;

  return (
    <CityPage
      id="about"
      label={`About ${identity.name}`}
      section={section}
      engine={engine}
      ready={ready}
    >
      <section className="about__section about__intro">
        <Rise as="h1" text={intro.title} />
        <div className="about__lede">
          <Soft text={intro.text} />
          <p className="about__links">
            {identity.links.map((l) => (
              <a key={l.href} href={l.href} {...external(l.href)}>
                {l.label}
              </a>
            ))}
            <a href={`mailto:${identity.email}`}>Email</a>
          </p>
        </div>
      </section>

      <section className="about__section about__story">
        <Statement text={intro.story} />
      </section>

      <Near className="about__map">
        <HomeMap key={theme} steps={steps} homeLabel={homeLabel} pins={pins} day={day} />
      </Near>
      <p className="about__source">
        Boundaries: <a href="https://github.com/datameet/maps">DataMeet</a>, simplified (
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY</a>). Mumbai and Navi Mumbai
        wards: <a href="https://github.com/datameet/Municipal_Spatial_Data">DataMeet</a>, simplified
        (<a href="https://creativecommons.org/licenses/by-sa/2.5/in/">CC BY-SA</a>).
      </p>

      <section className="about__section" data-section="experience">
        <Rise text={experienceTitle} />
        <dl className="about__stats">
          {stats.map((s) => (
            <div key={s.label}>
              <dt>{s.label}</dt>
              <dd>
                <Gather text={s.value} />
              </dd>
            </div>
          ))}
        </dl>
        <div className="about__plate about__roles">
          <Roles key={theme} />
        </div>
        <div className="about__pair">
          <Credits id="achievements" title="Awards" rows={awards} />
          <Credits id="education" title="Education" rows={education} />
        </div>
      </section>

      <section className="about__section about__split" data-section="skills">
        <div>
          <Rise text={strengths.title} />
          <ul className="about__strengths">
            {strengths.items.map((s) => (
              <li key={s.title}>
                <h3>{s.title}</h3>
                <Soft text={s.text} />
              </li>
            ))}
          </ul>
          <p className="about__hint">{strengths.hint}</p>
        </div>
        <Near className="about__plate about__helix">
          <SkillStrands key={theme} groups={groups} day={day} />
        </Near>
      </section>

      <section className="about__section about__split about__split--wide">
        <div>
          <Rise key={`t${liveKey}`} text={words.title} />
          <Soft key={`s${liveKey}`} text={words.text} />
          <p className="about__hint">
            {activity.hint} Updated {updated}.
          </p>
        </div>
        <Near className="about__plate about__pulse">
          <Pulse key={`${theme}|${liveKey}`} activity={live} />
        </Near>
      </section>

      <section className="about__section">
        <Rise text={goodToKnow.title} />
        <ul className="about__plate about__readers">
          {goodToKnow.readers.map((r) => (
            <li key={r.who}>
              <h3>{r.who}</h3>
              <Soft text={r.text} />
              <a href={r.link.href} {...external(r.link.href)}>
                {r.link.label}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="about__section about__contact">
        <Rise text={contact.title} />
        <Soft text={contact.text} />
        <div className="about__write">
          <Action href={CONTACT} label={contact.button} done={contact.done} />
        </div>
        <a className="about__email" href={`mailto:${identity.email}`}>
          {identity.email}
        </a>
      </section>
    </CityPage>
  );
}
