import { useEffect, useRef, useState } from 'react';
import { still } from '@core/city/action/matrix/run';
import { settled } from '@core/city/action/matrix/timeline';
import { parseRoute } from '@core/city/routes';
import { MatrixKey, type MatrixKeyRef } from './MatrixKey';
import { follow, plainClick } from './pages';
import { useEngine } from './scene';
import './Action.css';

const PLACES = {
  home: 'To the city',
  about: 'To About',
  projects: 'To Projects',
  project: 'To the project',
  contact: 'To Contact',
};
/** a link's press plays this many times as fast as the key's own, so the page changes soon after the click */
const RATE = 2.5;
/** s the decoded word is held, locked, before the page changes */
const HOLD = 0.12;

interface Props {
  /** one of the site's own addresses: /about, /skills, /projects, /contact */
  href: string;
  label: string;
  /** the word a click decodes, as the link opens; without it, the place it goes to */
  done?: string;
}

/** The site's button for going somewhere: a real link on a matrix key, which decodes where it goes on a click. */
export function Action({ href, label, done }: Props) {
  const engine = useEngine();
  const last = done ?? PLACES[parseRoute(href)?.page ?? 'home'];
  const key = useRef<MatrixKeyRef>(null);
  const [busy, setBusy] = useState(false);
  const leaving = useRef(0);
  useEffect(() => () => clearTimeout(leaving.current), []);

  return (
    <a
      className="keyed action"
      href={href}
      aria-label={label}
      data-busy={busy}
      onFocus={(e) => key.current?.setFocus(e.currentTarget.matches(':focus-visible'))}
      onBlur={() => key.current?.setFocus(false)}
      onClick={(e) => {
        if (!plainClick(e)) return;
        e.preventDefault();
        e.stopPropagation();
        if (busy) return;
        key.current?.press(last, undefined, RATE);
        setBusy(true);
        // the word decodes first, then the link is followed
        leaving.current = window.setTimeout(
          () => {
            setBusy(false);
            follow(href, engine);
          },
          still.matches ? 0 : (settled(last) / RATE + HOLD) * 1000,
        );
      }}
    >
      <MatrixKey ref={key} label={label} />
    </a>
  );
}
