import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { Stage, type StageOptions } from './ui/Stage';
import { EngineContext, FlatContext, emitFrame } from './ui/scene';
import { ContactPanel } from './ui/ContactPanel';
import { ProjectsPanel } from './ui/ProjectsPanel';
import { AboutPanel, HeroPanel, SkillsPanel } from './ui/Sections';
import { identity, sections, titles } from '@core/city/content';
import { keepSensor, localStore, sensorNote } from '@core/city/sensors';

import { TOTAL, SECTION_IDS, readSections, sectionAnchor } from '@core/city/engine/timeline';
import type { EngineCallbacks, EngineHandle, FrameInfo } from '@core/city/engine/Engine';
import type { HoverInfo } from '@core/city/engine/picker';
import { SiteMenu } from './ui/SiteMenu';
import { Ways } from './ui/Ways';
import { DaySwitch } from './ui/DaySwitch';
import { PlayLayer } from './ui/play/PlayLayer';
import { emitPlay, usePlayMode } from './ui/play/store';
import { Opening } from './ui/Opening';
import { Still } from './ui/Still';
import { useAddress } from './ui/useAddress';
import { useIdle } from './ui/useIdle';
import { useDay } from './ui/theme';
import { ProjectLayer } from './showcase/components/ProjectLayer';
import { fly, follow, useCityRoute, usePage, usePath } from './ui/pages';
import { AboutPage, ContactPage, ProjectsPage } from './ui/lazyPages';

// The section rail's curve: the middle of an ellipse's right side, in a 100 × 100 box (stretched by the CSS).
// SPAN is how much of the ellipse's half height it covers; nearer 1 bends the ends harder.
const SPAN = 0.846;
const DEPTH = 1 - Math.sqrt(1 - SPAN * SPAN);
const RAIL_ARC = `M0 0 A${100 / DEPTH} ${50 / SPAN} 0 0 1 0 100`;
/** how far the curve has fallen back from its apex at height t (0 top … 1 bottom): 0 at the middle, 1 at the ends */
const railBow = (t: number) => (1 - Math.sqrt(1 - ((2 * t - 1) * SPAN) ** 2)) / DEPTH;

/** px a plate moves when the camera leans all the way after the pointer */
const SWAY = 6;

/**
 * `quality`: how the city is drawn, or null for no 3D at all. The page can be read and scrolled at once, over a still of
 * the same view, and the city fades in when it is built. `arrive`: a first visit, which begins before the city's gates (Opening.tsx).
 */
export function App({ quality, arrive }: { quality: StageOptions | null; arrive: boolean }) {
  const [flat, setFlat] = useState(quality === null);
  const [engine, setEngine] = useState<EngineHandle | null>(null);
  const [pictured, setPictured] = useState(false); // something of the city is to be seen, still or moving
  const [built, setBuilt] = useState(false);
  const ready = built || flat;
  const [opening, setOpening] = useState(arrive); // the gates are still there, shut or moving
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [fps, setFps] = useState(0);
  const [stop, setStop] = useState(0); // the section the city rests at; `active` changes on the way there
  const [note, setNote] = useState<{ text: string; last: boolean } | null>(null);
  const playing = usePlayMode() !== 'scroll';
  const day = useDay();
  const page = usePage();
  const covered = page !== null;
  const over = useCityRoute().page !== 'home'; // a page, or a project's
  const path = usePath();

  const panels = useRef<(HTMLElement | null)[]>([]);
  const railFill = useRef<HTMLSpanElement>(null);
  const activeRef = useRef(0);
  const tip = useRef<HTMLDivElement>(null);
  const length = useRef<HTMLDivElement>(null);
  const lastFrame = useRef<FrameInfo | null>(null);

  // Opened at a page's own address, the home page is not made until that page is left: nobody sees it, and a crawler
  // would read it as part of the page (ADR-107). Settled while rendering, so it is there as soon as the page is not.
  const [unseen, setUnseen] = useState(over);
  if (unseen && !over) setUnseen(false);

  const shown = useCallback(() => setPictured(true), []);
  const onFrame = useCallback((f: FrameInfo) => {
    lastFrame.current = f;
    f.opacities.forEach((o, i) => {
      const el = panels.current[i];
      if (!el) return;
      el.style.opacity = o.toFixed(3);
      el.style.setProperty('--enter', (1 - o).toFixed(3));
      const on = o > 0.55;
      if (el.dataset.on !== String(on)) el.dataset.on = String(on);
      el.style.visibility = o < 0.005 ? 'hidden' : 'visible';
    });
    const ui = panels.current[0]?.closest<HTMLElement>('.ui');
    ui?.style.setProperty('--scrim', (0.35 + 0.65 * f.opacities[0]).toFixed(3));
    // against the camera, as what is nearer does
    ui?.style.setProperty('--sway', `${(f.shift * -SWAY).toFixed(2)}px`);
    if (railFill.current)
      railFill.current.style.clipPath = `inset(-8px -10px ${(100 - (f.T / TOTAL) * 100).toFixed(2)}% -10px)`;
    if (f.active !== activeRef.current) {
      activeRef.current = f.active;
      setActive(f.active);
    }
    emitFrame(f);
  }, []);

  const callbacks: EngineCallbacks = {
    progress: (p) => p >= 1 && setPictured(true),
    ready: () => setBuilt(true),
    frame: onFrame,
    hover: (h) => {
      setHover((prev) => (prev?.id === h?.id ? prev : h));
      if (h && tip.current) tip.current.style.transform = `translate(${h.x + 18}px, ${h.y + 14}px)`;
    },
    openProject: (slug) => follow(`/projects/${slug}`, null),
    sectionChange: (_, i) => setStop(i),
    play: emitPlay,
    found: (n, i, all) => {
      keepSensor(localStore(), i);
      setNote({ text: sensorNote(n, all), last: n === all });
    },
    error: (e) => {
      console.warn('The 3D city stopped; showing the page without it.', e);
      emitPlay({ mode: 'scroll', speed: 0 });
      setFlat(true);
    },
  };

  useAddress(engine, stop, path);
  useIdle(built && !flat && !over && !playing);

  // a word about a sensor, and longer about the last one: the drones take a while
  useEffect(() => {
    if (!note) return;
    const id = window.setTimeout(() => setNote(null), note.last ? 9000 : 4000);
    return () => clearTimeout(id);
  }, [note]);

  useEffect(() => {
    if (!engine) return;
    const id = window.setInterval(() => setFps(Math.round(engine.stats().fps)), 1000);
    return () => window.clearInterval(id);
  }, [engine]);

  useEffect(() => {
    document.title = titles[path.replace(/(.)\/$/, '$1')] ?? titles['/']!;
  }, [path]);

  // before the other effects: what they measure depends on it
  useLayoutEffect(() => {
    document.documentElement.dataset.city = flat ? 'flat' : built ? 'ready' : 'loading';
  }, [flat, built]);

  // the sections made only now take their places from the last picture, before they are painted
  useLayoutEffect(() => {
    if (!unseen && !flat && lastFrame.current) onFrame(lastFrame.current);
  }, [unseen, flat, onFrame]);

  // Until the engine takes over, the page's own scrolling moves the sections.
  useEffect(() => {
    if (ready) return;
    const opacities = SECTION_IDS.map(() => 0);
    let asked = 0;
    const read = () => {
      asked = 0;
      const way = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const T = Math.min(1, Math.max(0, scrollY / way)) * TOTAL;
      onFrame({ T, opacities, active: readSections(T, opacities), shift: 0 });
    };
    const ask = () => void (asked ||= requestAnimationFrame(read));
    read();
    addEventListener('scroll', ask, { passive: true });
    return () => {
      removeEventListener('scroll', ask);
      cancelAnimationFrame(asked);
    };
  }, [ready, onFrame]);

  // Without the engine nothing reports where the reader is: watch the sections themselves.
  useEffect(() => {
    if (!flat || unseen) return;
    panels.current.forEach((el) => el?.removeAttribute('style'));
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach(
          (e) =>
            e.isIntersecting &&
            setActive(SECTION_IDS.indexOf(e.target.id as (typeof SECTION_IDS)[number])),
        ),
      { rootMargin: '-45% 0px -45% 0px' },
    );
    panels.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [flat, unseen]);

  // The About, Projects and Contact pages stand over the city, in place of the site's own overlay.
  useEffect(() => {
    if (!covered) return;
    const root = document.documentElement;
    root.classList.add('about-open');
    return () => {
      root.classList.remove('about-open');
      // a project opened from the page takes the focus itself
      if (location.pathname === '/')
        document.querySelector<HTMLElement>('.metro__toggle')?.focus({ preventScroll: true });
    };
  }, [covered]);

  // the words stood there as the gates opened; once the visitor has left them they come in like the others (gates.css)
  useEffect(() => {
    if (stop > 0) delete document.documentElement.dataset.came;
  }, [stop]);

  // a page opened over it ends the opening for good
  useEffect(() => {
    if (!over || !opening) return;
    setOpening(false);
  }, [over, opening]);

  // Keyboard: ↑/↓ or PageUp/PageDown step between sections, and between the roles at Experience.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        !engine ||
        playing || // the same keys steer the car
        e.defaultPrevented ||
        (e.target as Element)?.closest?.('input, textarea, select')
      )
        return;
      // an open page keeps the scene still
      if (document.documentElement.matches('.work-open, .about-open')) return;
      // on a button the space bar presses it
      if (e.key === ' ' && (e.target as Element)?.closest?.('button, summary, [role=button]'))
        return;
      const down = e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey);
      const up = e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey);
      if (!down && !up) return;
      e.preventDefault();
      engine.step(down ? 1 : -1); // a role at a time at Experience
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [engine, playing]);

  return (
    <EngineContext.Provider value={engine}>
      <FlatContext.Provider value={flat}>
        {flat || !quality ? (
          <Still at={active} onShown={shown} />
        ) : (
          <>
            <Still under at={active} onShown={shown} />
            <Stage
              options={quality}
              callbacks={callbacks}
              onEngine={setEngine}
              onStill={() => setFlat(true)}
              spacer={length}
            />
            {/* its length is the timeline's; the stops mark where each section rests */}
            <div
              ref={length}
              className="scroll-space"
              style={{ '--total': TOTAL } as CSSProperties}
            >
              {SECTION_IDS.map((id, i) => (
                <span
                  key={id}
                  className="scroll-space__stop"
                  style={{ '--at': sectionAnchor(i) } as CSSProperties}
                />
              ))}
            </div>
          </>
        )}

        <div
          className={`ui ${opening ? '' : 'is-ready'}`}
          data-arrival={active === 0 || undefined}
          inert={over}
        >
          <div className="ui__scrim" />
          <header className="top" data-ui>
            <button
              className="brand"
              onClick={() => fly('hero', engine)}
              aria-label={`${identity.name}, back to the top`}
            >
              <span className="brand__mark">◢◤</span>
              <span className="brand__name">{identity.name}</span>
            </button>
            <Ways active={active} />
            {/* those pages have their own switch: start this one afresh from where that one was left */}
            <DaySwitch key={covered ? 'covered' : 'shown'} engine={engine} />
          </header>

          <nav
            className="rail"
            aria-label="Sections"
            data-ui
            data-over={active === 0 || flat ? 'haze' : 'city'}
          >
            <span className="rail__arc" aria-hidden="true">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                <path d={RAIL_ARC} />
              </svg>
              <span ref={railFill} className="rail__fill">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="rail-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" style={{ stopColor: 'var(--cyan)' }} />
                      <stop offset="1" style={{ stopColor: 'var(--magenta)' }} />
                    </linearGradient>
                  </defs>
                  <path d={RAIL_ARC} />
                </svg>
              </span>
            </span>
            {sections.map((s, i) => (
              <button
                key={s.id}
                className={`rail__item ${active === i ? 'is-active' : ''}`}
                style={{ '--k': railBow(i / (sections.length - 1)) } as CSSProperties}
                onClick={() => fly(s.id, engine)}
                aria-current={active === i}
              >
                <span className="rail__index">{s.index}</span>
                <span className="rail__label">{s.label}</span>
              </button>
            ))}
          </nav>

          {!unseen && (
            <main inert={playing}>
              <HeroPanel ref={(el) => void (panels.current[0] = el)} />
              <AboutPanel ref={(el) => void (panels.current[1] = el)} />
              <ProjectsPanel ref={(el) => void (panels.current[2] = el)} />
              <SkillsPanel ref={(el) => void (panels.current[3] = el)} />
              <ContactPanel ref={(el) => void (panels.current[4] = el)} />
            </main>
          )}

          <div ref={tip} className={`tip ${hover ? 'is-on' : ''}`} aria-hidden="true">
            <span className="tip__label">{hover?.label}</span>
            <span className="tip__hint">Click to travel</span>
          </div>

          <PlayLayer engine={flat ? null : engine} over={over} />
          <p className="note" role="status" data-on={note !== null}>
            {note?.text}
          </p>
          <p className="visually-hidden" role="status">
            {engine && stop > 0 && !playing ? sections[stop]!.label : ''}
          </p>

          {!flat && (
            <footer className="hud" aria-hidden="true">
              <span>{fps} FPS</span>
              <span>{day ? 'SECTOR 7 · CLEAR 24°' : 'SECTOR 7 · RAIN 94%'}</span>
            </footer>
          )}
        </div>

        {/* the page being read is the main one; the home page's own <main> is inert behind it, or not made */}
        <div role={over ? 'main' : undefined}>
          <div inert={covered}>
            <ProjectLayer />
          </div>

          {page && (
            <Suspense fallback={null}>
              {page.id === 'about' && (
                <AboutPage engine={engine} ready={ready} section={page.section} />
              )}
              {page.id === 'projects' && <ProjectsPage engine={engine} ready={ready} />}
              {page.id === 'contact' && <ContactPage engine={engine} ready={ready} />}
            </Suspense>
          )}
        </div>

        {/* over the pages too: it is the way round the whole site */}
        <SiteMenu active={active} />

        {opening && !over && <Opening ready={pictured} onOver={() => setOpening(false)} />}
      </FlatContext.Provider>
    </EngineContext.Provider>
  );
}
