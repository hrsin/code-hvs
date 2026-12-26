import { useEffect, useRef } from 'react';
import { liquid, LIQUID_WAIT } from '@core/city/action/liquid';
import { still } from '@core/city/action/painter';
import { parseRoute } from '@core/city/routes';
import { follow, plainClick } from './pages';
import { useEngine } from './scene';
import { useDay } from './theme';
import './Action.css';

/** where a link leads, in words: what a button shows as it opens when it has no `done` of its own */
export const PLACES = {
  home: 'To the city',
  about: 'To About',
  projects: 'To Projects',
  project: 'To the project',
  contact: 'To Contact',
};

interface Props {
  /** one of the site's own addresses: /about, /skills, /projects, /contact */
  href: string;
  label: string;
  /** the words that surface as the link opens; without it, the place it goes to */
  done?: string;
}

/**
 * Not in use since ADR-104 (SignAction took its place). A button for going somewhere: a real link drawn as the Ferrofluid button, a pool of glossy liquid that
 * rises under the pointer and surges into new words on a click (ADR-082).
 */
export function Action({ href, label, done }: Props) {
  const last = done ?? PLACES[parseRoute(href)?.page ?? 'home'];
  const engine = useEngine();
  const day = useDay();
  const link = useRef<HTMLAnchorElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const leaving = useRef(0);

  useEffect(() => liquid(link.current!, canvas.current!, label, last, day), [label, last, day]);
  useEffect(() => () => clearTimeout(leaving.current), []);

  return (
    <a
      ref={link}
      className="action action--liquid"
      href={href}
      onClick={(e) => {
        if (!plainClick(e)) return;
        e.preventDefault();
        e.stopPropagation();
        clearTimeout(leaving.current);
        // the click plays first, briefly
        leaving.current = window.setTimeout(
          () => follow(href, engine),
          still.matches ? 0 : LIQUID_WAIT,
        );
      }}
    >
      <canvas ref={canvas} aria-hidden="true" />
      <span>{label}</span>
    </a>
  );
}
