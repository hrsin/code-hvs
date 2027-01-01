import { useEffect, useRef, useState } from 'react';
import type { EngineHandle, ViewId } from '@core/city/engine/Engine';
import { edgeAdvice, keepFlip, kmh, readFlip, VIEW_NAMES, type Advice } from '@core/city/flight';
import { localStore } from '@core/city/sensors';
import { Controls } from './Controls';
import { Reticle } from './Reticle';
import { usePlayFrame } from './store';

/** s after which the instructions step aside by themselves; the way back never does */
const BRIEF = 18;
/** s for which a new view says its name */
const NAMED = 1.8;

/** On screen while the visitor flies the car: the speed, how to steer, and always a way back. */
export function FlightPanel({ engine, touch }: { engine: EngineHandle; touch: boolean }) {
  const speed = useRef<HTMLOutputElement>(null);
  const arrow = useRef<HTMLSpanElement>(null);
  const [advice, setAdvice] = useState<Advice | null>(null);
  const [help, setHelp] = useState(true);
  const [flipped, setFlipped] = useState(() => readFlip(localStore()));
  const [view, setView] = useState<ViewId>();
  const [name, setName] = useState('');
  const [named, setNamed] = useState(false);

  const brief = useRef(0);
  useEffect(() => {
    brief.current = window.setTimeout(() => setHelp(false), BRIEF * 1000);
    return () => clearTimeout(brief.current);
  }, []);
  useEffect(() => engine.pilot.flip(flipped), [engine, flipped]);

  // a new view is named for a moment; the one the flight begins with is not
  useEffect(() => {
    if (!named) return;
    const id = window.setTimeout(() => setNamed(false), NAMED * 1000);
    return () => clearTimeout(id);
  }, [view, named]);

  // a button pressed with the mouse gives the keys back to the car: the space bar would press it again
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const at = document.activeElement;
      if (e.detail > 0 && at instanceof HTMLElement && at.matches('button, input')) at.blur();
    };
    addEventListener('click', onClick);
    return () => removeEventListener('click', onClick);
  }, []);

  usePlayFrame((i) => {
    if (i.mode !== 'flight') return;
    const text = `${kmh(i.speed)} km/h${i.backing ? ' · reverse' : i.boost ? ' · boost' : ''}`;
    const out = speed.current;
    if (out && out.textContent !== text) {
      out.textContent = text;
      out.toggleAttribute('data-boost', !!i.boost);
    }
    if (i.view !== view) {
      setView(i.view);
      if (view && i.view) {
        setName(VIEW_NAMES[i.view]);
        setNamed(true);
      }
    }
    // the arrow turns all the time; the words change only when the advice does, so a screen reader is not flooded
    if (arrow.current && i.limit)
      arrow.current.style.rotate = `${i.limit.high ? 180 : Math.round((i.limit.turn * 180) / Math.PI)}deg`;
    const next = edgeAdvice(i.limit, touch);
    setAdvice((now) => (now?.say === next?.say && now?.way === next?.way ? now : next));
  });

  const key = (name: string) => !touch && <kbd className="play__key">{name}</kbd>;
  return (
    <>
      {!touch && <Reticle />}
      <div className="edge sign" role="status" data-on={!!advice} data-good={advice?.good ?? false}>
        <span ref={arrow} className="edge__arrow" aria-hidden="true" />
        <strong className="edge__say">{advice?.say}</strong>
        <span className="edge__way">{advice?.way}</span>
      </div>
      <p className="sight" role="status" data-on={named}>
        {name}
      </p>
      <div className="play play--flight sign" role="group" aria-label="Flying" data-ui>
        <output ref={speed} className="play__speed" aria-live="off">
          0 km/h
        </output>
        {help && (
          <Controls
            touch={touch}
            flipped={flipped}
            flip={(on) => {
              setFlipped(on);
              keepFlip(localStore(), on);
            }}
          />
        )}
        <div className="play__row">
          <button type="button" className="chip is-main" onClick={() => engine.leave()}>
            Back to the page {key('Esc')}
          </button>
          <button type="button" className="chip" onClick={() => engine.pilot.view()}>
            View {key('Space')}
          </button>
          <button type="button" className="chip" onClick={() => engine.photo()}>
            Photo {key('P')}
          </button>
          <button
            type="button"
            className="chip"
            aria-expanded={help}
            onClick={() => {
              clearTimeout(brief.current); // from now on it stays as it was put
              setHelp((h) => !h);
            }}
          >
            Controls
          </button>
        </div>
      </div>
    </>
  );
}
