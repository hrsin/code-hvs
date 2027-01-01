import { useEffect, useState } from 'react';
import { copy } from '@core/city/content';
import type { EngineHandle } from '@core/city/engine/Engine';
import { usePlayFrame } from './store';

/** What is being done, by the engine's own names for it. The gates' words serve here too. */
const STAGES: Record<string, string> = { ...copy.gates.stages, ...copy.flying.stages };
/** s for which the page says that it did not work */
const SORRY = 8;

/**
 * Shown while the rest of the city is loaded for the first flight or photograph (ADR-132), with a way to call it off.
 * The page stays as it is behind it: scrolling on calls it off too.
 */
export function LoadingPanel({ engine, touch }: { engine: EngineHandle; touch: boolean }) {
  const [share, setShare] = useState<number | null>(null);
  const [stage, setStage] = useState('');
  const [failed, setFailed] = useState(false);

  usePlayFrame((i) => {
    setShare(i.loading === undefined ? null : Math.round(i.loading * 100));
    if (i.stage) setStage(i.stage);
    if (i.failed) setFailed(true);
    else if (i.loading !== undefined || i.ask || i.mode !== 'scroll') setFailed(false);
  });
  useEffect(() => {
    if (!failed) return;
    const id = window.setTimeout(() => setFailed(false), SORRY * 1000);
    return () => clearTimeout(id);
  }, [failed]);

  const on = share !== null;
  return (
    <div className="fetch sign" data-on={on || failed} data-ui>
      {/* always there, so that a screen reader hears it change; the figure is left to the bar */}
      <p className="fetch__say" role="status">
        {on && copy.flying.loading}
        {failed && copy.flying.failed}
      </p>
      {on && (
        <>
          <div
            className="fetch__bar"
            role="progressbar"
            aria-label={copy.flying.loading}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={share}
          >
            <span style={{ scale: `${share / 100} 1` }} />
          </div>
          {STAGES[stage] && (
            <p className="fetch__stage" aria-hidden="true">
              {STAGES[stage]}
            </p>
          )}
          <button type="button" className="chip" onClick={() => engine.leave()}>
            Stay on the page{!touch && ' (Esc)'}
          </button>
        </>
      )}
    </div>
  );
}
