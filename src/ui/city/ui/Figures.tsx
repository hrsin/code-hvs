import { useId, useMemo, useState, type CSSProperties } from 'react';
import { board, lamps, span } from '@core/city/card/lamps';
import { stats } from '@core/city/content';
import { useArrived } from '../type/effects';
import './Figures.css';

/** The light over a card: a beam in the section's colour, with dust falling through it. */
export function Beam() {
  return (
    <div className="beam" aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => (
        <i
          key={i}
          style={
            {
              '--x': (((i * 61) % 100) - 50) / 100, // scattered, the same every time
              '--t': `${9 + ((i * 37) % 8)}s`,
              '--d': `${-((i * 53) % 17)}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** My key figures, one at a time under the beam. The capsule changes them, lamp by lamp. */
export function Figures() {
  const [at, setAt] = useState(0);
  const on = useArrived();
  const name = useId();
  const all = useMemo(() => board(stats.map((s) => s.value)), []);
  const wide = Math.max(...stats.map((s) => span(s.value))) + 1;
  const { value, label } = stats[at]!;
  return (
    <div className="figures">
      <div aria-live="polite">
        <span className="sr-only">{value} </span>
        {lamps(value) ? (
          <svg
            className="figures__lamps"
            viewBox={`${-wide / 2} -3.7 ${wide} 7.4`}
            aria-hidden="true"
          >
            {all.map((l) => (
              <circle
                key={`${l.x},${l.y}`}
                cx={l.x}
                cy={l.y}
                r="0.36"
                data-on={on && l.lit.includes(at)}
                // they don't all light at once
                style={
                  {
                    '--d': `${Math.round(Math.abs(Math.sin(l.x * 7.3 + l.y * 9)) * 320)}ms`,
                  } as CSSProperties
                }
              />
            ))}
          </svg>
        ) : (
          <span className="figures__plain" aria-hidden="true">
            {value}
          </span>
        )}
        <p className="figures__label">{label}</p>
      </div>
      <div
        className="capsule"
        role="radiogroup"
        aria-label="Key figures"
        style={{ '--i': at, '--count': stats.length } as CSSProperties}
      >
        {stats.map((s, i) => (
          <label key={s.value}>
            <input
              type="radio"
              name={name}
              aria-label={`${s.value} ${s.label}`}
              checked={i === at}
              onChange={() => setAt(i)}
            />
            <span aria-hidden="true">{s.short}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
