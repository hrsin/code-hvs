import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { floorAt } from '@core/city/about/lift';
import { experience } from '@core/city/content';
import type { Role } from '@core/city/contentTypes';
import { css, HUES } from '@core/city/halcyon/city/marks/billboard-plan';
import { Room } from './Rooms';
import './Roles.css';

const FLOOR = 170; // in the drawing's units, like everything below
const ROOF = 66;
const CAR = 58;
const DOWN = ROOF + experience.length * FLOOR; // the street

const tone = (i: number) => ({ '--tone': css(HUES[i % HUES.length]!) }) as CSSProperties;

/** One role in full, in its colour on the city's billboard. On a phone the work is folded away behind a button, unless a link led to this role. */
function Entry({ role: r, at, level }: { role: Role; at: number; level: number }) {
  const [open, setOpen] = useState(() => globalThis.location?.hash === `#${r.anchor}`);
  const work = `${r.anchor}-work`;
  return (
    <li id={r.anchor} data-open={open} style={tone(at)}>
      {/* the heading names the company too; the eye finds it on the next line */}
      <h3 aria-level={level}>
        {r.title}
        <span className="visually-hidden">, {r.org}</span>
      </h3>
      <p className="roles__where">
        <span className="roles__org" aria-hidden="true">
          {r.org},
        </span>{' '}
        <span>{r.when.replace(' — ', ' to ')}</span>
      </p>
      <button
        type="button"
        className="roles__more"
        aria-expanded={open}
        aria-controls={work}
        aria-label={`What I did as ${r.title}`}
        onClick={() => setOpen(!open)}
      >
        What I did
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      <div id={work} className="roles__work">
        <ul className="roles__points">
          {r.work.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
        <ul className="roles__skills" aria-label="Skills">
          {r.tags.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>
    </li>
  );
}

/** The roles, newest first, beside a tower with a floor for each: the lift goes where one reads, and lights it. `level`: of their headings, for screen readers. */
export function Roles({ level }: { level: number }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current!;
    const page = el.closest<HTMLElement>('.about')!;
    const items = [...el.querySelectorAll('ol > li')];
    const floors = [...el.querySelectorAll('.tower__floor')];
    const car = el.querySelector('.tower__car')!;
    const cable = el.querySelector('.tower__cable')!;
    const tower = el.querySelector<HTMLElement>('.tower')!;
    let raf = 0;

    const move = () => {
      raf = 0;
      const box = el.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) return;
      // on a phone the tower stands over the words, and one reads below it
      const over = tower.offsetWidth > box.width * 0.6 ? tower.getBoundingClientRect().bottom : 0;
      const at = floorAt(
        items.map((li) => li.getBoundingClientRect().top),
        over + (innerHeight - over) * 0.42,
      );
      const y = ROOF + at * FLOOR + FLOOR - CAR - 4;
      car.setAttribute('transform', `translate(0 ${y.toFixed(1)})`);
      cable.setAttribute('d', `M321 ${ROOF}V${y.toFixed(1)}`);
      const now = Math.round(at);
      for (const set of [items, floors])
        set.forEach((x, i) => x.toggleAttribute('data-active', i === now));
    };
    const ask = () => {
      raf ||= requestAnimationFrame(move);
    };
    const resize = new ResizeObserver(ask);
    resize.observe(el);
    page.addEventListener('scroll', ask, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      page.removeEventListener('scroll', ask);
    };
  }, []);

  return (
    <div ref={root} className="roles">
      <div className="tower" aria-hidden="true">
        <svg viewBox={`0 0 380 ${DOWN + 24}`}>
          <path d={`M190 ${ROOF}V6M180 22h20M184 12h12M60 ${ROOF}V48h56v18M250 ${ROOF}V40h30v26`} />
          <path className="tower__walls" d={`M20 ${ROOF}H360V${DOWN + 14}H20z`} />
          {experience.map((r, i) => (
            <g
              key={r.anchor}
              className="tower__floor"
              style={tone(i)}
              transform={`translate(0 ${ROOF + i * FLOOR})`}
            >
              <rect className="tower__light" x="20" width="262" height={FLOOR} />
              <g className="tower__room">
                <Room of={r.anchor} />
              </g>
              <path className="tower__lamp" d="M100 5H202" />
              <path d={`M20 ${FLOOR}H360`} />
            </g>
          ))}
          <path d={`M282 ${ROOF}V${DOWN}M300 ${ROOF}V${DOWN}M342 ${ROOF}V${DOWN}`} />
          <path className="tower__cable" />
          <g className="tower__car">
            <rect x="303" width="36" height={CAR} />
            <path d="M321 4v50" />
          </g>
        </svg>
      </div>
      <ol>
        {experience.map((r, i) => (
          <Entry key={r.anchor} role={r} at={i} level={level} />
        ))}
      </ol>
    </div>
  );
}
