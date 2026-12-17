import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useEngine, useSceneFrame } from '../../ui/scene';
import { HEADING, PROJECTS, SUBHEADING, projectIndex } from '@core/city/showcase/content';
import { useDay } from '../../ui/theme';
import { useRoute } from '../lib/route';
import { applyPalette } from '@core/city/showcase/applyPalette';
import { ProjectPage } from './ProjectPage';
import styles from './OrbitShowcase.module.css';
import '../fonts.css';
import '../tokens.css';

const pad = (n: number) => String(n).padStart(2, '0');
/** screen px the pointer must travel before a press becomes a drag */
const DRAG_SLOP = 6;

interface Drag {
  id: number;
  x0: number;
  hit: { index: number; front: boolean } | null;
  dragging: boolean;
  perCard: number;
  samples: { x: number; t: number }[];
}

/** what a press on these doesn't start: the UI over the scene */
const OVER_UI = '[data-ui], .panel, button, a, input, textarea, [role="dialog"]';

/**
 * The orbit showcase's DOM layer: the HUD (title, counter and hold line, prev / pause / next, hint) in the stage's
 * part of the view, drag and click on the cards (raycast by the engine), ← / → while the projects view is up, the
 * invisible proxy button over the front card, a live region, and the project page at /projects/<slug>.
 */
export function OrbitShowcase() {
  const engine = useEngine();
  const api = engine?.showcase ?? null;
  const route = useRoute();
  const root = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
  const proxy = useRef<HTMLButtonElement>(null);
  const drag = useRef<Drag | null>(null);
  const [index, setIndex] = useState(0);
  const [on, setOn] = useState(false);
  const [paused, setPaused] = useState(false);
  const [grabbing, setGrabbing] = useState(false);
  const [tuned, setMode] = useState<string | null>(null);
  const day = useDay();
  const mode = tuned ?? (day ? 'day' : 'night'); // the scene's, once there is one

  // the page on show: the open one, or the one still closing after the route went back
  const [prevSlug, setPrevSlug] = useState(route.slug);
  const [leaving, setLeaving] = useState<string | null>(null);
  if (route.slug !== prevSlug) {
    setPrevSlug(route.slug);
    setLeaving(route.slug === null ? prevSlug : null);
  }
  const pageSlug = route.slug ?? leaving;
  const pageIndex = projectIndex(pageSlug);
  const covered = route.slug !== null;

  // the engine: its palette on the HUD, the per-frame elements, the front card and presence
  useEffect(() => {
    if (!api) return;
    api.bind({ progress: progress.current, proxy: proxy.current });
    let shown: typeof api.palette = null;
    const sync = () => {
      // the palette changes with the time of day: put it on the faces and the HUD
      if (api.palette && api.palette !== shown && root.current) {
        shown = api.palette;
        applyPalette(shown, root.current);
        setMode(shown.mode);
      }
      setIndex(api.carousel.centre());
      setOn(api.presence > 0.6);
    };
    sync();
    return api.listen(sync);
  }, [api]);

  useSceneFrame(() => {
    if (!api || !root.current) return;
    const k = Math.min(1, Math.max(0, (api.presence - 0.55) / 0.35));
    root.current.style.setProperty('--here', k.toFixed(3));
  });

  useEffect(() => api?.hold('pause', paused), [api, paused]);

  // a page over the view: the showcase holds (and stops drawing once the page has opened); the scene keeps still
  useEffect(() => {
    document.documentElement.classList.toggle('work-open', covered);
    if (!api) return;
    api.setCovered(covered);
    const i = projectIndex(route.slug);
    if (i >= 0) api.carousel.goToIndex(i); // closing the page lands on its project
  }, [api, covered, route.slug]);

  const next = useCallback(() => api && api.carousel.go(api.carousel.to + 1), [api]);
  const prev = useCallback(() => api && api.carousel.go(api.carousel.to - 1), [api]);
  const open = useCallback(() => {
    if (!api) return;
    route.open(PROJECTS[api.carousel.centre()].slug);
  }, [api, route]);

  // ← / → move the cards while the projects view is up (not while a page is open)
  useEffect(() => {
    if (!api || !on) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        document.documentElement.matches('.work-open, .about-open')
      )
        return;
      if (e.defaultPrevented || (e.target as Element | null)?.closest?.('input, textarea, select'))
        return;
      if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
      else return;
      e.preventDefault();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [api, on, next, prev]);

  // drag anywhere over the scene to turn the ring; click the front card to open it, a neighbour to bring it round
  useEffect(() => {
    if (!api || !on) return;
    const c = api.carousel;
    const swallowClick = () => {
      const stop = (e: Event) => {
        e.stopPropagation();
        removeEventListener('click', stop, true);
      };
      addEventListener('click', stop, true);
      setTimeout(() => removeEventListener('click', stop, true), 0);
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || drag.current || covered) return;
      if ((e.target as Element | null)?.closest?.(OVER_UI)) return;
      drag.current = {
        id: e.pointerId,
        x0: e.clientX,
        hit: api.hit(e.clientX, e.clientY),
        dragging: false,
        perCard: api.pxPerCard(),
        samples: [{ x: e.clientX, t: e.timeStamp }],
      };
    };
    let origin = 0;
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) {
        if (e.pointerType === 'mouse') {
          const h = api.hit(e.clientX, e.clientY);
          api.hold('hover', !!h?.front);
        }
        return;
      }
      if (d.id !== e.pointerId) return;
      const dx = e.clientX - d.x0;
      if (!d.dragging && Math.abs(dx) > DRAG_SLOP) {
        d.dragging = true;
        setGrabbing(true);
        c.grab();
        origin = c.pos();
      }
      if (!d.dragging) return;
      // dragging left brings the next card round: one card per neighbour's distance on screen
      c.dragTo(origin - dx / d.perCard);
      d.samples.push({ x: e.clientX, t: e.timeStamp });
      if (d.samples.length > 6) d.samples.shift();
    };
    const finish = (e: PointerEvent, cancelled: boolean) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      drag.current = null;
      if (d.dragging) {
        setGrabbing(false);
        // velocity over the last ~100 ms, in cards per second (+ towards the next)
        const recent = d.samples.filter((s) => e.timeStamp - s.t < 100);
        const a = recent[0] ?? d.samples[d.samples.length - 1];
        const dt = (e.timeStamp - a.t) / 1000;
        c.release(cancelled || dt <= 0 ? 0 : -(e.clientX - a.x) / d.perCard / dt);
        swallowClick(); // a drag isn't a click on whatever is under the pointer
      } else if (!cancelled && d.hit) {
        if (d.hit.front) route.open(PROJECTS[d.hit.index].slug);
        else c.goToIndex(d.hit.index);
      }
    };
    const up = (e: PointerEvent) => finish(e, false);
    const cancel = (e: PointerEvent) => finish(e, true);
    addEventListener('pointerdown', down);
    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointerup', up);
    addEventListener('pointercancel', cancel);
    return () => {
      removeEventListener('pointerdown', down);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', cancel);
      api.hold('hover', false);
    };
  }, [api, on, covered, route]);

  const project = PROJECTS[index];
  const accent = api?.palette?.accents.get(project.accent) ?? project.accent;

  return (
    <div
      ref={root}
      data-mode={mode}
      className={`sc-root ${styles.root} ${on ? styles.on : ''} ${grabbing ? styles.grabbing : ''}`}
      style={{ '--accent': accent } as CSSProperties}
    >
      <div className={styles.frame} aria-hidden={!on}>
        <header className={styles.title}>
          <h2>{HEADING}</h2>
          <p>{SUBHEADING}</p>
        </header>

        <div className={styles.counter} aria-hidden="true">
          <span>
            {pad(index + 1)} <span className={styles.of}>/ {pad(PROJECTS.length)}</span>
          </span>
          <span className={styles.track}>
            <span ref={progress} className={styles.bar} />
          </span>
        </div>

        <nav className={styles.controls} aria-label="Projects" data-ui>
          <button
            className={styles.button}
            onClick={prev}
            aria-label="Previous project"
            tabIndex={on ? 0 : -1}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button
            className={styles.button}
            onClick={() => setPaused((p) => !p)}
            aria-pressed={paused}
            aria-label="Pause autoplay"
            tabIndex={on ? 0 : -1}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {paused || api?.still ? (
                <path d="M8 5l11 7-11 7z" className={styles.solid} />
              ) : (
                <path d="M9 5v14M15 5v14" />
              )}
            </svg>
          </button>
          <button
            className={styles.button}
            onClick={next}
            aria-label="Next project"
            tabIndex={on ? 0 : -1}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </nav>

        <p className={styles.hint} aria-hidden="true">
          drag or ← → to browse · click a card to open it
        </p>
      </div>

      <button
        ref={proxy}
        className={styles.proxy}
        data-ui
        tabIndex={on ? 0 : -1}
        aria-label={`Open ${project.name}: ${project.tagline}`}
        onClick={open}
        onFocus={() => api?.hold('focus', true)}
        onBlur={() => api?.hold('focus', false)}
      />

      <p className={styles.visuallyHidden} aria-live="polite">
        {on
          ? `Project ${index + 1} of ${PROJECTS.length}: ${project.name}, ${project.kind}. ${project.tagline}`
          : ''}
      </p>

      {pageIndex >= 0 && (
        <div style={{ pointerEvents: 'auto' }}>
          <ProjectPage
            index={pageIndex}
            closing={route.slug === null}
            origin={() => api?.frontRect()}
            onClose={route.close}
            onShow={route.replace}
            onClosed={() => {
              setLeaving(null);
              if (document.activeElement?.closest('.metro')) return; // left through the menu, for somewhere else
              // back to the card it came from: the front one, or without 3D the one in the list
              const card = document.querySelector<HTMLElement>(
                `.card a[href="/projects/${pageSlug}"]`,
              );
              (api ? proxy.current : card)?.focus({ preventScroll: true });
            }}
          />
        </div>
      )}
    </div>
  );
}
