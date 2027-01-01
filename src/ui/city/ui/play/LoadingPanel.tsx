import { useEffect, useState } from 'react';
import type { EngineHandle } from '@core/city/engine/Engine';
import { usePlayFrame } from './store';

/** s for which the page says that it did not work */
const SORRY = 8;

/**
 * Shown while the rest of the city is loaded for the first flight or photograph (ADR-132), with a way to call it off.
 * The page stays as it is behind it: scrolling on calls it off too.
 */
export function LoadingPanel({ engine, touch }: { engine: EngineHandle; touch: boolean }) {
  const [share, setShare] = useState<number | null>(null);
  const [failed, setFailed] = useState<'load' | 'slow' | null>(null);

  usePlayFrame((i) => {
    setShare(i.loading === undefined ? null : Math.round(i.loading * 100));
    if (i.failed) setFailed('load');
    else if (i.slow) setFailed('slow');
    else if (i.loading !== undefined || i.mode !== 'scroll') setFailed(null);
  });
  useEffect(() => {
    if (!failed) return;
    const id = window.setTimeout(() => setFailed(null), SORRY * 1000);
    return () => clearTimeout(id);
  }, [failed]);

  const on = share !== null;
  return (
    <div className="fetch sign" data-on={on || failed !== null} data-ui>
      {/* always there, so that a screen reader hears it change; the figure is left to the bar */}
      <p className="fetch__say" role="status">
        {on && 'Getting the rest of the city ready'}
        {failed === 'load' && 'The rest of the city did not load. Please try again.'}
        {failed === 'slow' && 'This computer is too slow to fly the city smoothly.'}
      </p>
      {on && (
        <>
          <div
            className="fetch__bar"
            role="progressbar"
            aria-label="The rest of the city"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={share}
          >
            <span style={{ scale: `${share / 100} 1` }} />
          </div>
          <button type="button" className="chip" onClick={() => engine.leave()}>
            Stay on the page{!touch && ' (Esc)'}
          </button>
        </>
      )}
    </div>
  );
}
