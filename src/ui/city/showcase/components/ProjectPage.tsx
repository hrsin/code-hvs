import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { memory, takeOpening } from '@core/city/projects/memory';
import { PROJECTS } from '@core/city/showcase/content';
import { Screen } from '../../projects/Screen';
import { PROJECTS_PAGE, plainClick, replacePath } from '../../ui/pages';
import { useScroller } from '../../ui/scroller';
import { Sign } from '../../ui/sign/Sign';
import { SignAction } from '../../ui/sign/SignAction';
import { Soft } from '../../type/PageWords';
import { Print, Roll } from '../../type/Words';
import { served, useSeen } from '../../type/effects';
import styles from './ProjectPage.module.css';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** ms: the page opening out of the card and closing back into it (keep equal to the CSS transition) */
const EXPAND_MS = 720;

interface Props {
  index: number;
  closing: boolean;
  /** the middle card's place on screen; undefined when there are no cards to open out of */
  origin: () => DOMRect | null | undefined;
  onClose: () => void;
  /** shows another project's page in place of this one */
  onShow: (slug: string) => void;
  /** the page has closed (its closing animation is over) */
  onClosed: () => void;
}

/** The clip that makes the page exactly cover the card */
function clipTo(r: DOMRect | null) {
  if (!r) return 'inset(50%)';
  return `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px)`;
}

/** Moves the page's screen from where the picture was to its own place. */
function growFrom(screen: HTMLElement, from: DOMRect) {
  if (reducedMotion()) return;
  const to = screen.getBoundingClientRect();
  screen.animate(
    [
      {
        transformOrigin: '0 0',
        transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`,
      },
      { transformOrigin: '0 0', transform: 'none' },
    ],
    { duration: EXPAND_MS, easing: 'cubic-bezier(0.7, 0, 0.2, 1)' },
  );
}

/**
 * A project's own page: its screen and story scroll on the left, the facts stay on the right. From the city it opens
 * out of the middle card (a clip-path growing from the card's rectangle to the window) and closes back into it; from
 * the projects page, the screen chosen there grows into this one. Esc, the back button or the browser's back closes it.
 */
export function ProjectPage({ index, closing, origin, onClose, onShow, onClosed }: Props) {
  const project = PROJECTS[index];
  const next = PROJECTS[(index + 1) % PROJECTS.length];
  const prev = PROJECTS[(index - 1 + PROJECTS.length) % PROJECTS.length];
  const page = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const screen = useRef<HTMLCanvasElement>(null);
  const fromList = useRef(false);
  const [there] = useState(() => served.now); // it was being read already: nothing in it comes in again
  const originRef = useRef(origin);
  const closedRef = useRef(onClosed);
  useEffect(() => {
    originRef.current = origin;
    closedRef.current = onClosed;
  });

  useScroller(page);

  // open: from the card's rectangle to the whole window
  useLayoutEffect(() => {
    const el = page.current;
    if (!el) return;
    back.current?.focus({ preventScroll: true });
    const picture = takeOpening();
    if (picture) {
      fromList.current = true;
      growFrom(screen.current!, picture);
      return;
    }
    const from = originRef.current();
    if (reducedMotion() || from === undefined) return;
    el.style.transition = 'none';
    el.style.clipPath = clipTo(from);
    void el.offsetWidth; // apply the start before the transition
    el.style.transition = '';
    el.style.clipPath = 'inset(0px 0px 0px 0px round 0px)';
  }, []);

  // close: back into the card, then tell the showcase
  useEffect(() => {
    const el = page.current;
    if (!closing || !el) return;
    const into = originRef.current();
    if (reducedMotion() || into === undefined) {
      closedRef.current();
      return;
    }
    el.scrollTo({ top: 0 });
    el.style.clipPath = clipTo(into);
    const done = setTimeout(() => closedRef.current(), EXPAND_MS);
    return () => clearTimeout(done);
  }, [closing]);

  // another project: start at the top, and the projects page will start at it too
  useEffect(() => {
    memory.slug = PROJECTS[index].slug;
    page.current?.scrollTo({ top: 0 });
  }, [index]);

  // The buttons go with the project they were pressed in: whoever used one finds the next one's in its place, and the
  // large one at the end leads to the start of the next story.
  const pressed = useRef<'Previous' | 'Next' | 'end' | null>(null);
  const go = (to: string, by: 'Previous' | 'Next' | 'end') => {
    pressed.current = by;
    onShow(to);
  };
  useLayoutEffect(() => {
    const by = pressed.current;
    pressed.current = null;
    const el = page.current!;
    if (!by || el.contains(document.activeElement)) return;
    const same = [...el.querySelectorAll<HTMLElement>(`button[aria-label^="${by}: "]`)];
    (by === 'end' ? el.querySelector<HTMLElement>('h1') : same.find((b) => b.offsetParent))?.focus({
      preventScroll: true,
    });
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);

  const d = project.detail;
  const facts = [
    ['Role', d.role],
    ['Team', d.team],
    ['Year', d.year],
    ['Duration', d.duration],
    ['Field', project.kind.replaceAll(' · ', ', ')],
    ['Built with', d.stack.join(', ')],
  ].filter(([, value]) => value);
  const steps = (
    <>
      <SignAction
        className={styles.turn}
        name={`Previous: ${prev.name}`}
        label={
          <>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
            <span>Previous</span>
          </>
        }
        onClick={() => go(prev.slug, 'Previous')}
      />
      <SignAction
        className={styles.turn}
        name={`Next: ${next.name}`}
        label={
          <>
            <span>Next: {next.name}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </>
        }
        onClick={() => go(next.slug, 'Next')}
      />
    </>
  );
  return (
    <div
      ref={page}
      className={`${styles.page} ${closing ? styles.closing : ''}`}
      data-there={there || undefined}
      style={{ '--hue': project.accent } as CSSProperties}
      role="dialog"
      aria-label={d.title}
    >
      <div className={styles.glow} aria-hidden="true" />
      <header className={styles.bar}>
        <SignAction ref={back} back className={styles.back} label="Back" onClick={onClose} />
        {/* a narrow window's way on: a wide one has it at the foot of the facts */}
        <span className={styles.step}>{steps}</span>
      </header>

      {/* key: each project's content animates in afresh */}
      <article key={project.slug} className={styles.body}>
        <div className={styles.hero}>
          <Screen
            ref={screen}
            project={project}
            run="always"
            label={
              project.stat
                ? `${project.name}: ${project.stat.label}, ${project.stat.prefix ?? ''}${project.stat.value}${project.stat.suffix ?? ''}`
                : project.name
            }
          />
        </div>

        <div className={styles.facts}>
          <div className={styles.where}>
            <a
              href={PROJECTS_PAGE}
              onClick={(e) => {
                if (!plainClick(e)) return;
                e.preventDefault();
                if (fromList.current) onClose();
                else replacePath(PROJECTS_PAGE);
              }}
            >
              All projects
            </a>
            <span>
              {index + 1} of {PROJECTS.length}
            </span>
          </div>
          <h1 className={styles.name} tabIndex={-1}>
            <Print text={d.title} play cell={10} delay={420} />
          </h1>
          {project.status && <p className={styles.status}>{project.status}</p>}
          <p className={styles.tagline}>{project.tagline}</p>
          <dl className={styles.meta}>
            {facts.map(([term, value]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {d.link && (
            <a
              className={`sign-action ${styles.cta}`}
              href={d.link.href}
              target="_blank"
              rel="noreferrer"
            >
              {d.link.label}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 17L17 7M9 7h8v8" />
              </svg>
            </a>
          )}
          <div className={styles.foot}>{steps}</div>
        </div>

        <div className={styles.story}>
          {d.highlights.length > 0 && (
            <section className={styles.highlights} aria-label="Highlights">
              {d.highlights.map((h) => (
                <Highlight key={h.label} {...h} tone={project.accent} />
              ))}
            </section>
          )}

          <section className={styles.overview} aria-label="Overview">
            <Soft text={d.overview} />
          </section>

          {d.sections.length > 0 && (
            <div className={styles.sections}>
              {d.sections.map((s) => (
                <section key={s.title}>
                  <h2>{s.title}</h2>
                  <Soft text={s.body} />
                </section>
              ))}
            </div>
          )}

          <button
            className={styles.next}
            onClick={() => go(next.slug, 'end')}
            style={{ '--hue': next.accent } as CSSProperties}
          >
            <Screen project={next} run="never" className={styles.nextScreen} />
            <span className={styles.nextWords}>
              <span className={styles.nextLabel}>Next project</span>
              <span className={styles.nextName}>
                <span className={styles.nextInk}>{next.name}</span>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </span>
          </button>
        </div>
      </article>
    </div>
  );
}

function Highlight({ value, label, tone }: { value: string; label: string; tone: string }) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <Sign ref={box} className={styles.highlight} tone={tone}>
      <span className={styles.value}>
        <Roll text={value} play={useSeen(box)} />
      </span>
      <span className={styles.label}>{label}</span>
    </Sign>
  );
}
