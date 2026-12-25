import type { CSSProperties } from 'react';
import { experience } from '@core/city/content';
import { css, HUES } from '@core/city/halcyon/city/marks/billboard-plan';
import './RoleCards.css';

/** A row per role, newest first, in its colour on the billboard: only what, where and when. The work is on /experience. */
export function RoleCards() {
  return (
    <ol className="roles-list">
      {experience.map((r, i) => (
        <li
          key={r.anchor}
          className="role"
          style={{ '--tone': css(HUES[i % HUES.length]!) } as CSSProperties}
        >
          <h3 className="role__title">{r.title}</h3>
          <p className="role__when">{r.when}</p>
          <p className="role__org">{r.org}</p>
        </li>
      ))}
    </ol>
  );
}
