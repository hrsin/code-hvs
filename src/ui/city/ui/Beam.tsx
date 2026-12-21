import type { CSSProperties } from 'react';
import './Beam.css';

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
