import { useEffect, useRef, type MouseEvent } from 'react';
import type { EngineHandle } from '@core/city/engine/Engine';
import { hasFinePointer } from '@core/utils/media';
import { AskPanel } from './AskPanel';
import { FlightPanel } from './FlightPanel';
import { LoadingPanel } from './LoadingPanel';
import { PhotoPanel } from './PhotoPanel';
import { playInfo, usePlayMode } from './store';
import { useOffered } from './useOffered';
import '../sign/sign.css';
import './play.css';

/**
 * Flying the car and photographing the city: the two buttons at every stop, their keys (F and P), and the panel that
 * takes the page's place meanwhile. Not offered on phones. `over`: a page stands over the city, which ends both.
 */
export function PlayLayer({ engine, over }: { engine: EngineHandle | null; over: boolean }) {
  const mode = usePlayMode();
  const offered = useOffered();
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
    if (over) engine?.leave(); // from a flight, or from waiting for one
  }, [over, mode, engine]);

  useEffect(() => {
    if (!engine || over || !offered) return;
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
  }, [engine, over, offered]);

  if (!engine) return null;
  /** Someone who came by the keyboard is given their place back afterwards. */
  const start = (what: 'fly' | 'photo') => (e: MouseEvent<HTMLButtonElement>) => {
    from.current = e.detail === 0 ? e.currentTarget : null;
    engine[what]();
  };
  return (
    <>
      {offered && (
        <div className="offer" data-ui>
          <button type="button" className="chip" onClick={start('fly')}>
            Fly the city
          </button>
          <button type="button" className="chip" onClick={start('photo')}>
            Photo
          </button>
        </div>
      )}
      <AskPanel engine={engine} />
      <LoadingPanel engine={engine} touch={touch} />
      <div ref={panel}>
        {mode === 'flight' && <FlightPanel engine={engine} touch={touch} />}
        {mode === 'photo' && <PhotoPanel engine={engine} touch={touch} first={playInfo().lens} />}
      </div>
    </>
  );
}
