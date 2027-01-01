import { useEffect, useRef, type RefObject } from 'react';
import type {
  createEngine,
  EngineCallbacks,
  EngineHandle,
  EngineOptions,
} from '@core/city/engine/Engine';
import { filmFor } from '@core/city/film/choose';
import { cityLoad, showsCity } from '@ui/lib/cityLoad';

// Thin React adapter: owns the canvas, builds the engine once, disposes it on unmount.
// Callbacks are read through a ref so re-renders never rebuild the world.

/**
 * The films are not in git (ADR-123), so the build says which are there: a page that had to ask the server first would
 * keep its visitor waiting for the answer, up to 2.7 s where the film was not yet at hand (ADR-138).
 */
const THERE = {
  tall: import.meta.env.PUBLIC_CITY_FILM === '1',
  wide: import.meta.env.PUBLIC_CITY_FILM === '1' && import.meta.env.PUBLIC_CITY_FILM_WIDE === '1',
};

export function Stage(props: {
  options: EngineOptions;
  callbacks: EngineCallbacks;
  onEngine(e: EngineHandle | null): void;
  /** What gives the page its length: the city measures it out itself. On the page before this mounts. */
  spacer: RefObject<HTMLElement | null>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cbs = useRef(props.callbacks);
  cbs.current = props.callbacks;
  const onEngine = useRef(props.onEngine);
  onEngine.current = props.onEngine;

  const options = useRef(props.options); // read once, when the city is built
  const spacer = useRef(props.spacer);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctrl = new AbortController();
    let engine: EngineHandle | null = null;
    const proxy: EngineCallbacks = {
      progress: (p, l) => cbs.current.progress?.(p, l),
      ready: () => cbs.current.ready?.(),
      frame: (f) => cbs.current.frame?.(f),
      hover: (h) => cbs.current.hover?.(h),
      error: (e) => {
        cityLoad.fail();
        cbs.current.error?.(e);
      },
      openProject: (slug) => cbs.current.openProject?.(slug),
      sectionChange: (id, i) => cbs.current.sectionChange?.(id, i),
      play: (i) => cbs.current.play?.(i),
      found: (n, i, all) => cbs.current.found?.(n, i, all),
      timed: (t) => {
        cityLoad.timed(t);
        cbs.current.timed?.(t);
      },
      paced: (n) => {
        cityLoad.paced(n);
        cbs.current.paced?.(n);
      },
    };
    // Not for a tab in the background: a city takes much of a computer, and may never be looked at.
    const seen = new Promise<void>((go) => {
      const look = () => {
        if (document.hidden) return;
        document.removeEventListener('visibilitychange', look);
        go();
      };
      document.addEventListener('visibilitychange', look, { signal: ctrl.signal });
      look();
    });
    // Loaded on its own, so the page around it doesn't wait for it (and goes without it when there is no 3D).
    seen
      .then(async () => {
        const { tier, auto } = options.current;
        const calm = auto && matchMedia('(prefers-reduced-motion: reduce)').matches;
        const cut = filmFor(tier, location.search, innerWidth, innerHeight, calm);
        const begin = (create: typeof createEngine) => {
          ctrl.signal.throwIfAborted();
          const length = spacer.current.current;
          const all = { ...options.current, ...(length ? { spacer: length } : {}) };
          return create(el, all, proxy, ctrl.signal);
        };
        // a film is no loading time of the 3D city: it is not reported as one
        if (cut && THERE[cut]) {
          try {
            const film =
              cut === 'tall'
                ? await import('@core/city/film/engine')
                : await import('@core/city/film/joined');
            return await begin(film.createEngine);
          } catch (e) {
            ctrl.signal.throwIfAborted();
            console.warn('The film of the city did not load; building the city instead.', e);
          }
        }
        if (showsCity(location.pathname)) cityLoad.begin(performance.now());
        return begin((await import('@core/city/engine/Engine')).createEngine);
      })
      .then((e) => {
        if (ctrl.signal.aborted) {
          e.dispose();
          return;
        }
        engine = e;
        onEngine.current(e);
      })
      .catch((err: unknown) => {
        cityLoad.fail();
        if (err instanceof DOMException && err.name === 'AbortError') return;
        cbs.current.error?.(err instanceof Error ? err : new Error(String(err)));
      });
    return () => {
      ctrl.abort();
      engine?.dispose();
      onEngine.current(null);
    };
  }, []);

  return <canvas ref={canvas} className="stage" aria-hidden="true" />;
}
