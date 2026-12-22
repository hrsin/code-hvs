import { useEffect, useRef, type CSSProperties } from 'react';
import { experience } from '@core/city/content';
import { MatrixAction } from './MatrixAction';
import './RoleCards.css';

/** A card per role, newest first: stacked beside a lit rail, and a sideways swipe on phones. */
export function RoleCards() {
  const list = useRef<HTMLDivElement>(null);
  // data-more: there are cards below the ones in sight. Not a CSS scroll timeline: that is an animation
  // that never ends, and Firefox has none.
  useEffect(() => {
    const el = list.current!;
    const look = () => {
      el.dataset.more = String(el.scrollHeight - el.clientHeight - el.scrollTop > 4);
    };
    const ro = new ResizeObserver(look);
    ro.observe(el);
    ro.observe(el.firstElementChild!);
    el.addEventListener('scroll', look, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', look);
    };
  }, []);
  return (
    <>
      {/* it scrolls where the window is small, so the keyboard has to reach it */}
      <div ref={list} className="role-cards" data-ui role="region" aria-label="Roles" tabIndex={0}>
        <ol className="role-cards__list">
          {experience.map((r, i) => (
            <li
              key={r.anchor}
              className="role"
              // --at: how far along the rail's colours, 0% newest … 100% oldest
              style={
                {
                  '--i': i,
                  '--at': `${(i / Math.max(1, experience.length - 1)) * 100}%`,
                } as CSSProperties
              }
            >
              <div className="role__head">
                <h3 className="role__title">{r.title}</h3>
                <p className="role__when">{r.when}</p>
              </div>
              <p className="role__org">{r.org}</p>
              <p className="role__text">{r.text}</p>
              <ul className="role__tags" aria-label="Skills">
                {r.tags.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </div>
      <div className="role-cards__action">
        <MatrixAction href="/experience" label="Experience" />
      </div>
    </>
  );
}
