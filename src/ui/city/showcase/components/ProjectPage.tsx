import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { PROJECTS, type Project } from '@core/city/showcase/content';
import { drawFace } from '@core/city/showcase/lib/faces';
import { CARD_H, CARD_W, TEXTURE_SCALE } from '@core/city/showcase/lib/geometry';
import { SETTLED } from '@core/city/showcase/lib/motion';
import { useEngine } from '../../ui/scene';
import { useScroller } from '../../ui/scroller';
import { Soft } from '../../type/PageWords';
import { Print, Roll } from '../../type/Words';
import { useSeen } from '../../type/effects';
import styles from './ProjectPage.module.css';

const pad = (n: number) => String(n).padStart(2, '0');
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

/**
 * A project's own page. It opens out of the middle card (a clip-path growing from the card's rectangle to the
 * window) and closes back into it; Esc, the back button or the browser's back closes it.
 */
export function ProjectPage({ index, closing, origin, onClose, onShow, onClosed }: Props) {
  // the sign colour the card has in the scene (by day deep enough to read on a pale page)
  const palette = useEngine()?.showcase.palette;
  const tuned = (accent: string) => palette?.accents.get(accent) ?? accent;
  const project = PROJECTS[index];
  const next = PROJECTS[(index + 1) % PROJECTS.length];
  const prev = PROJECTS[(index - 1 + PROJECTS.length) % PROJECTS.length];
  const page = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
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

  // another project: start at the top
  useEffect(() => {
    page.current?.scrollTo({ top: 0 });
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);

  const d = project.detail;
  const meta = [
    ['Year', d.year],
    ['Role', d.role],
    ['Team', d.team],
    ['Duration', d.duration],
  ].filter(([, value]) => value);
  return (
    <div
      ref={page}
      className={`${styles.page} ${closing ? styles.closing : ''}`}
      style={{ '--accent': tuned(project.accent) } as CSSProperties}
      role="dialog"
      aria-label={d.title}
    >
      <div className={styles.glow} aria-hidden="true" />
      <header className={styles.bar}>
        <button ref={back} className={styles.back} onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
          Back
        </button>
        <span className={styles.count}>
          {pad(index + 1)} <span className={styles.muted}>/ {pad(PROJECTS.length)}</span>
        </span>
        <span className={styles.step}>
          <button
            className={styles.round}
            onClick={() => onShow(prev.slug)}
            aria-label={`Previous: ${prev.name}`}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button
            className={styles.round}
            onClick={() => onShow(next.slug)}
            aria-label={`Next: ${next.name}`}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </span>
      </header>

      {/* key: each project's content animates in afresh */}
      <article key={project.slug} className={styles.body}>
        <section className={styles.hero}>
          <div className={styles.intro}>
            <p className={styles.kicker}>
              {pad(index + 1)} — {project.kind}
              {project.status && <span className={styles.status}>{project.status}</span>}
            </p>
            <h1 className={styles.name}>
              <Print text={d.title} play cell={10} delay={420} />
            </h1>
            <p className={styles.tagline}>{project.tagline}</p>
            {meta.length > 0 && (
              <dl className={styles.meta}>
                {meta.map(([term, value]) => (
                  <div key={term}>
                    <dt>{term}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {d.link && (
              <a className={styles.cta} href={d.link.href} target="_blank" rel="noreferrer">
                {d.link.label}
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M7 17L17 7M9 7h8v8" />
                </svg>
              </a>
            )}
          </div>
          <LiveCard project={project} index={index} />
        </section>

        {d.highlights.length > 0 && (
          <section className={styles.highlights} aria-label="Highlights">
            {d.highlights.map((h) => (
              <Highlight key={h.label} {...h} />
            ))}
          </section>
        )}

        <section className={styles.overview}>
          <h2 className={styles.heading}>Overview</h2>
          <Soft text={d.overview} />
        </section>

        {d.sections.length > 0 && (
          <section
            className={styles.sections}
            style={{ '--count': d.sections.length } as CSSProperties}
          >
            {d.sections.map((s, i) => (
              <div key={s.title} className={styles.section}>
                <span className={styles.num}>{pad(i + 1)}</span>
                <h2>{s.title}</h2>
                <Soft text={s.body} />
              </div>
            ))}
          </section>
        )}

        <section className={styles.stack}>
          <h2 className={styles.heading}>Built with</h2>
          <ul>
            {d.stack.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>

        <button
          className={styles.next}
          onClick={() => onShow(next.slug)}
          style={{ '--next': tuned(next.accent) } as CSSProperties}
        >
          <span className={styles.nextLabel}>Next project</span>
          <span className={styles.nextName}>
            <span className={styles.nextInk}>{next.name}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
          <span className={styles.nextKind}>{next.kind}</span>
        </button>
      </article>
    </div>
  );
}

function Highlight({ value, label }: { value: string; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box} className={styles.highlight}>
      <span className={styles.value}>
        <Roll text={value} play={useSeen(box)} />
      </span>
      <span className={styles.label}>{label}</span>
    </div>
  );
}

/** The project's card, flat and live: it counts up as the page opens, its visual keeps moving */
function LiveCard({ project, index }: { project: Project; index: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c) return;
    if (reducedMotion()) {
      drawFace(c, project, index, SETTLED, 6, 1);
      return;
    }
    let raf = 0,
      t0 = -1;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (t0 < 0) t0 = now;
      const t = (now - t0) / 1000;
      drawFace(c, project, index, Math.min(t - 0.3, SETTLED), t + 6, 1);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [project, index]);
  return (
    <div className={styles.card}>
      <canvas
        ref={ref}
        width={CARD_W * TEXTURE_SCALE}
        height={CARD_H * TEXTURE_SCALE}
        role="img"
        aria-label={
          project.stat
            ? `${project.name}: ${project.stat.label}, ${project.stat.prefix ?? ''}${project.stat.value}${project.stat.suffix ?? ''}`
            : project.name
        }
      />
    </div>
  );
}
