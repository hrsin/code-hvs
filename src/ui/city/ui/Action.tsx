import { useEffect, useRef, useState } from 'react';
import { FLAP_WAIT, still } from '@core/city/action/flap';
import { parseRoute } from '@core/city/routes';
import { Flaps } from './Flaps';
import { follow, plainClick } from './pages';
import { useEngine } from './scene';
import './Action.css';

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
  /** what the board turns to on a click, as the link opens; without it, the place it goes to */
  done?: string;
}

/** The site's button for going somewhere: a real link on a departure board, which names the place when pointed at. */
export function Action({ href, label, done }: Props) {
  const engine = useEngine();
  const place = PLACES[parseRoute(href)?.page ?? 'home'];
  const last = done ?? place;
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const leaving = useRef(0);
  useEffect(() => () => clearTimeout(leaving.current), []);

  return (
    <a
      className="flapped action"
      href={href}
      aria-label={label}
      data-busy={busy}
      onPointerEnter={() => setOver(true)}
      onPointerLeave={() => setOver(false)}
      onFocus={(e) => setOver(e.currentTarget.matches(':focus-visible'))}
      onBlur={() => setOver(false)}
      onClick={(e) => {
        if (!plainClick(e)) return;
        e.preventDefault();
        e.stopPropagation();
        clearTimeout(leaving.current);
        setBusy(true);
        // the click plays first, briefly
        leaving.current = window.setTimeout(
          () => {
            setBusy(false);
            setOver(false);
            follow(href, engine);
          },
          still.matches ? 0 : FLAP_WAIT,
        );
      }}
    >
      <Flaps texts={[label, place, last]} show={busy ? last : over ? place : label} />
    </a>
  );
}
