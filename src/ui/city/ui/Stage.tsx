import { useEffect, useRef, type RefObject } from 'react';
import type { EngineCallbacks, EngineHandle, EngineOptions } from '@core/city/engine/Engine';
import { filmFor, filmIsThere } from '@core/city/film/choose';
import { cityLoad, showsCity } from '@ui/lib/cityLoad';

// Thin React adapter: owns the canvas, builds the engine once, disposes it on unmount.
// Callbacks are read through a ref so re-renders never rebuild the world.

/** Only a build made for it looks for the films (ADR-123): anywhere else each device would ask for files that are not there. */
const FILM = import.meta.env.PUBLIC_CITY_FILM === '1';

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
        const cut = FILM && filmFor(tier, location.search, innerWidth, innerHeight, calm);
        // a film is no loading time of the 3D city: it is not reported as one
        if (cut && (await filmIsThere(cut))) {
          return cut === 'tall'
            ? import('@core/city/film/engine')
            : import('@core/city/film/joined');
        }
        if (showsCity(location.pathname)) cityLoad.begin(performance.now());
        return import('@core/city/engine/Engine');
      })
      .then(({ createEngine }) => {
        ctrl.signal.throwIfAborted();
        const length = spacer.current.current;
        return createEngine(
          el,
          { ...options.current, ...(length ? { spacer: length } : {}) },
          proxy,
          ctrl.signal,
        );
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
