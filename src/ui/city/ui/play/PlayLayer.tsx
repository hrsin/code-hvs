import { useEffect, useRef, type MouseEvent } from 'react';
import type { EngineHandle } from '@core/city/engine/Engine';
import { hasFinePointer } from '@core/utils/media';
import { FlightPanel } from './FlightPanel';
import { PhotoPanel } from './PhotoPanel';
import { playInfo, usePlayMode } from './store';
import '../sign/sign.css';
import './play.css';

/**
 * Flying the car and photographing the city: the two buttons at every stop, their keys (F and P), and the panel that
 * takes the page's place meanwhile. `over`: a page stands over the city, which ends both.
 */
export function PlayLayer({ engine, over }: { engine: EngineHandle | null; over: boolean }) {
  const mode = usePlayMode();
  const panel = useRef<HTMLDivElement>(null);
  const from = useRef<HTMLElement | null>(null);
  const touch = !hasFinePointer();

  useEffect(() => {
    document.documentElement.dataset.play = mode;
    if (mode === 'scroll') {
      from.current?.focus({ preventScroll: true });
      from.current = null;
      return;
    }
    // Tab goes on from the panel, without a ring round a button that nobody has asked for yet
    const button = panel.current?.querySelector('button');
    button?.focus({ preventScroll: true });
    button?.blur();
  }, [mode]);

  useEffect(() => {
    if (over && mode !== 'scroll') engine?.leave();
  }, [over, mode, engine]);

  useEffect(() => {
    if (!engine || over) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const at = e.target as Element;
      if (at.closest?.('input:not([type=range], [type=checkbox]), textarea, select')) return;
      if (document.querySelector('.metro[data-open="true"]')) return;
      if (e.code === 'KeyF' && playInfo().mode === 'scroll') engine.fly();
      else if (e.code === 'KeyP') engine.photo();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [engine, over]);

  if (!engine) return null;
  /** Someone who came by the keyboard is given their place back afterwards. */
  const start = (what: 'fly' | 'photo') => (e: MouseEvent<HTMLButtonElement>) => {
    from.current = e.detail === 0 ? e.currentTarget : null;
    engine[what]();
  };
  return (
    <>
      <div className="offer" data-ui>
        <button type="button" className="chip" onClick={start('fly')}>
          Fly the city
        </button>
        <button type="button" className="chip" onClick={start('photo')}>
          Photo
        </button>
      </div>
      <div ref={panel}>
        {mode === 'flight' && <FlightPanel engine={engine} touch={touch} />}
        {mode === 'photo' && <PhotoPanel engine={engine} touch={touch} first={playInfo().lens} />}
      </div>
    </>
  );
}
