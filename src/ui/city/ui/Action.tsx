import { useEffect, useRef } from 'react';
import { electric, ELECTRIC_WAIT } from '@core/city/action/electric';
import { liquid, LIQUID_WAIT } from '@core/city/action/liquid';
import { still } from '@core/city/action/painter';
import { follow, plainClick } from './pages';
import { useEngine } from './scene';
import { useDay } from './theme';
import './Action.css';

type Props = {
  /** one of the site's own addresses: /about, /skills, /projects, /#contact */
  href: string;
  label: string;
} & (
  | { look: 'electric' } // in the city
  | { look: 'liquid'; done: string } // on the pages over it; `done` surfaces as the link opens
);

/** The site's button for going somewhere: a real link, drawn by one of the two button designs. */
export function Action(props: Props) {
  const { href, label, look } = props;
  const done = props.look === 'liquid' ? props.done : '';
  const engine = useEngine();
  const day = useDay();
  const link = useRef<HTMLAnchorElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const leaving = useRef(0);

  useEffect(
    () =>
      look === 'electric'
        ? electric(link.current!, canvas.current!)
        : liquid(link.current!, canvas.current!, label, done, day),
    [look, label, done, day],
  );
  useEffect(() => () => clearTimeout(leaving.current), []);

  return (
    <a
      ref={link}
      className={`action action--${look}`}
      href={href}
      onClick={(e) => {
        if (!plainClick(e)) return;
        e.preventDefault();
        e.stopPropagation();
        clearTimeout(leaving.current);
        // the click plays first, briefly
        const wait = still.matches ? 0 : look === 'electric' ? ELECTRIC_WAIT : LIQUID_WAIT;
        leaving.current = window.setTimeout(() => follow(href, engine), wait);
      }}
    >
      <canvas ref={canvas} aria-hidden="true" />
      <span>{label}</span>
    </a>
  );
}
