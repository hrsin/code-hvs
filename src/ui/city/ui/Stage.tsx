import { useEffect, useRef, type RefObject } from 'react';
import type {
  createEngine,
  EngineCallbacks,
  EngineHandle,
  EngineOptions,
} from '@core/city/engine/Engine';
import { filmFor } from '@core/city/film/choose';
import { askAll, readLink, sizesIn } from '@core/city/film/device';
import type { FilmOptions } from '@core/city/film/engine';
import { lightest } from '@core/city/film/size';
import { hasFinePointer } from '@core/utils/media';
import { cityLoad, showsCity } from '@ui/lib/cityLoad';
import { FILMS } from '../films';

// Thin React adapter: owns the canvas, builds the engine once, disposes it on unmount.
// Callbacks are read through a ref so re-renders never rebuild the world.

export interface StageOptions extends EngineOptions {
  /** A device that cannot draw the 3D city at all: it gets the film, or else the still pictures. */
  filmOnly?: boolean;
}

export function Stage(props: {
  options: StageOptions;
  callbacks: EngineCallbacks;
  onEngine(e: EngineHandle | null): void;
  /** This device plays not even the lightest film well: the still pictures, with all the words. */
  onStill(): void;
  /** What gives the page its length: the city measures it out itself. On the page before this mounts. */
  spacer: RefObject<HTMLElement | null>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cbs = useRef(props.callbacks);
  cbs.current = props.callbacks;
  const onEngine = useRef(props.onEngine);
  onEngine.current = props.onEngine;

  const onStill = useRef(props.onStill);
  onStill.current = props.onStill;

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
        const { filmOnly, ...city } = options.current;
        const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const begin = (create: typeof createEngine, more: Partial<FilmOptions> = {}) => {
          ctrl.signal.throwIfAborted();
          const length = spacer.current.current;
          const all = { ...city, ...(length ? { spacer: length } : {}), ...more };
          return create(el, all, proxy, ctrl.signal);
        };
        // a film is no loading time of the 3D city: it is not reported as one
        const cut = filmFor(location.search, innerWidth, innerHeight, calm);
        const there = sizesIn(FILMS);
        if (cut && there.some((r) => r.cut === cut)) {
          try {
            const [sizes, create] = await Promise.all([
              askAll(there),
              // a narrow window of a computer can be drawn wide later, and then it can fly
              !filmOnly && (cut === 'wide' || hasFinePointer())
                ? import('@core/city/film/joined').then((m) => m.createEngine)
                : import('@core/city/film/engine').then((m) => m.createPlain),
            ]);
            if (lightest(sizes, cut, readLink())) return await begin(create, { sizes });
            onStill.current();
            return null;
          } catch (e) {
            ctrl.signal.throwIfAborted();
            console.warn('The film of the city did not load; building the city instead.', e);
          }
        }
        if (filmOnly) {
          onStill.current();
          return null;
        }
        if (showsCity(location.pathname)) cityLoad.begin(performance.now());
        return begin((await import('@core/city/engine/Engine')).createEngine);
      })
      .then((e) => {
        if (!e) return;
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
