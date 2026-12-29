import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { memory, openFrom } from '@core/city/projects/memory';
import { goesRound } from '@core/city/projects/room';
import { createWall, type Wall } from '@core/city/projects/wall';
import { PROJECTS, projectIndex, type Project } from '@core/city/showcase/content';
import { still } from '../type/effects';
import { follow } from '../ui/pages';
import { useEngine } from '../ui/scene';
import { isDay, useDay } from '../ui/theme';
import { SignAction } from '../ui/sign/SignAction';

const first = (shown: readonly Project[]) => shown.find((p) => p.slug === memory.slug) ?? shown[0]!;

/** The curved wall of screens, and under it the project in the middle. */
export function WallView({ shown }: { shown: readonly Project[] }) {
  const engine = useEngine();
  const day = useDay();
  const canvas = useRef<HTMLCanvasElement>(null);
  const wall = useRef<Wall | null>(null);
  const [current, setCurrent] = useState(() => first(shown));
  const latest = useRef({ shown, engine });
  useEffect(() => {
    latest.current = { shown, engine };
  });

  // before the page shows: a project reached by name at once must find the wall there
  useLayoutEffect(() => {
    const cv = canvas.current!;
    const page = cv.closest('.about');
    const made = createWall(cv, {
      projects: PROJECTS,
      shown: latest.current.shown,
      start: first(latest.current.shown),
      still: () => still.matches,
      day: isDay,
      atTop: () => (page?.scrollTop ?? 0) < 8,
      onMiddle: (p) => {
        memory.slug = p.slug;
        setCurrent(p);
      },
      onOpen: (p) => {
        openFrom(made.middle());
        follow(`/projects/${p.slug}`, latest.current.engine);
      },
    });
    wall.current = made;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const at = e.target as Element | null;
      // fields use the arrows themselves, and so does the open menu
      if (at?.closest?.('input, textarea, select, .metro')) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      made.step(e.key === 'ArrowRight' ? 1 : -1);
      e.preventDefault();
    };
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('keydown', onKey);
      made.dispose();
    };
  }, []);

  useEffect(() => wall.current?.show(shown), [shown]);
  useEffect(() => wall.current?.redraw(), [day]);

  const at = shown.indexOf(current);
  const ends = !goesRound(shown.length);
  const open = () => openFrom(wall.current!.middle());
  return (
    <section
      className="wall"
      aria-label="Projects"
      style={{ '--hue': current.accent } as CSSProperties}
    >
      <canvas ref={canvas} className="wall__screens" aria-hidden="true" />
      <div className="wall__caption">
        <SignAction
          className="wall__step"
          label="‹"
          name="Previous project"
          tone={current.accent}
          disabled={ends && at <= 0}
          onClick={() => wall.current?.step(-1)}
        />
        <div className="wall__now">
          <div key={current.slug} aria-live="polite">
            <h2>{current.name}</h2>
            <p>{current.tagline}</p>
          </div>
          <SignAction
            href={`/projects/${current.slug}`}
            label="Open project"
            tone={current.accent}
            onGo={open}
          />
        </div>
        <SignAction
          className="wall__step"
          label="›"
          name="Next project"
          tone={current.accent}
          disabled={ends && at >= shown.length - 1}
          onClick={() => wall.current?.step(1)}
        />
      </div>
      {/* the screens are a picture: these are the same projects by name, and reaching one brings its screen round */}
      <ul className="wall__names visually-hidden">
        {shown.map((p) => (
          <li key={p.slug}>
            <a
              href={`/projects/${p.slug}`}
              onFocus={() => wall.current?.goTo(PROJECTS[projectIndex(p.slug)]!)}
              onClick={open}
            >
              {p.detail.title}
            </a>
            : {p.tagline}
          </li>
        ))}
      </ul>
    </section>
  );
}
