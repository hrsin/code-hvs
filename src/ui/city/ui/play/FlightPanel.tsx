import { useEffect, useRef, useState } from 'react';
import type { EngineHandle } from '@core/city/engine/Engine';
import { edgeAdvice, kmh, type Advice } from '@core/city/flight';
import { usePlayFrame } from './store';

/** s after which the instructions step aside; the way back never does */
const BRIEF = 14;
const KEYS: [string, string][] = [
  ['W', 'faster'],
  ['S', 'brake, hold to reverse'],
  ['A D', 'turn'],
  ['Space Shift', 'up and down'],
];
const TOUCH = ['Hold to fly', 'Drag to steer', 'Second finger to go faster'];

/** On screen while the visitor flies the car: the speed, how to steer, and always a way back. */
export function FlightPanel({ engine, touch }: { engine: EngineHandle; touch: boolean }) {
  const speed = useRef<HTMLOutputElement>(null);
  const arrow = useRef<HTMLSpanElement>(null);
  const [advice, setAdvice] = useState<Advice | null>(null);
  const [brief, setBrief] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setBrief(true), BRIEF * 1000);
    return () => clearTimeout(id);
  }, []);

  usePlayFrame((i) => {
    if (i.mode !== 'flight') return;
    const text = `${kmh(i.speed)} km/h${i.backing ? ' · reverse' : ''}`;
    if (speed.current && speed.current.textContent !== text) speed.current.textContent = text;
    // the arrow turns all the time; the words change only when the advice does, so a screen reader is not flooded
    if (arrow.current && i.limit)
      arrow.current.style.rotate = `${i.limit.high ? 180 : Math.round((i.limit.turn * 180) / Math.PI)}deg`;
    const next = edgeAdvice(i.limit, touch);
    setAdvice((now) => (now?.say === next?.say && now?.way === next?.way ? now : next));
  });

  return (
    <>
      <div className="edge sign" role="status" data-on={!!advice} data-good={advice?.good ?? false}>
        <span ref={arrow} className="edge__arrow" aria-hidden="true" />
        <strong className="edge__say">{advice?.say}</strong>
        <span className="edge__way">{advice?.way}</span>
      </div>
      <div className="play sign" role="group" aria-label="Flying" data-ui>
        <output ref={speed} className="play__speed" aria-live="off">
          0 km/h
        </output>
        {!brief && (
          <>
            <ul className="play__help">
              {touch
                ? TOUCH.map((t) => <li key={t}>{t}</li>)
                : KEYS.map(([k, t]) => (
                    <li key={k}>
                      <kbd>{k}</kbd> {t}
                    </li>
                  ))}
              {!touch && <li>or drag to steer</li>}
            </ul>
            <p className="play__note">
              Fly through a ring of light to land at its part of the page.
            </p>
          </>
        )}
        <div className="play__row">
          <button type="button" className="chip is-main" onClick={() => engine.leave()}>
            Back to the page{!touch && ' (Esc)'}
          </button>
          <button type="button" className="chip" onClick={() => engine.photo()}>
            Photo{!touch && ' (P)'}
          </button>
        </div>
      </div>
    </>
  );
}
