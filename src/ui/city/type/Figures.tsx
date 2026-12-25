import { useEffect, useRef } from 'react';
import { stats } from '@core/city/content';
import { playAct, type Act } from '@core/city/type/acts';
import { useArrived } from './effects';
import './headline.css';

/** how each of the three comes in: 20x is fast, 190+ are counted, and of 40% fewer that much is taken away */
const HOW: readonly Act[] = ['fast', 'count', 'fewer'];

/** A figure from each role, newest first, in the order of the billboard's panes. */
export function Figures() {
  const el = useRef<HTMLDListElement>(null);
  const on = useArrived();
  useEffect(() => {
    if (!on) return;
    const stops = [...el.current!.querySelectorAll<HTMLElement>('.figure__ink')].map((f, i) =>
      playAct(f, HOW[i % HOW.length]!),
    );
    return () => stops.forEach((s) => s());
  }, [on]);
  return (
    <dl ref={el} className="figures">
      {stats.map((s) => (
        <div key={s.value} className="figure">
          <dt>{s.label}</dt>
          <dd>
            <span className="visually-hidden">{s.value}</span>
            <span className="figure__ink" aria-hidden="true">
              {s.value}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
