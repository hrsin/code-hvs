import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import gsap from 'gsap';
import { ART } from './menuArt';
import './MetroMenu.css';

// The main menu is the city's metro: Line 7, the one the camera rides between sections, with the site's pages as its
// stations. A train waits at the station you're at and runs along the track to whichever one you point to; the LED
// destination board (the one on the train's front) names it, and a neon drawing acts out the word (menuArt.tsx). The panel pulls in from the right like a train: fast, then a long brake, its light trails closing up.

export interface Station {
  id: string;
  label: string;
  href: string;
  /** what is there: a line of text, or links to its parts */
  about: string | { id: string; label: string; href: string }[];
  /** css colour: the train, the sign and the drawing while it is the destination */
  light: string;
}

// The track, in px: it changes sides by SHIFT between stations, on the diagonal, like a line on a metro map
const X = 14;
const SHIFT = 22;
const OVER = 22; // how far it runs on past the first and last rows

function Track({ count, from, to }: { count: number; from: number; to: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const [row, setRow] = useState(0);
  useEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(() => {
      if (el.clientHeight) setRow((el.clientHeight - OVER * 2) / count);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [count]);

  const x = (i: number) => X + (i % 2) * SHIFT;
  const y = (i: number) => OVER + (i + 0.5) * row;
  let d = `M${X} 0`;
  for (let i = 0; i < count - 1; i++)
    d += `V${y(i) + (row - SHIFT) / 2}L${x(i + 1)} ${y(i) + (row + SHIFT) / 2}`;
  d += `V${OVER * 2 + row * count}`;
  // every leg is the same length, so a station is a distance along the path
  const at = (i: number) => OVER + row / 2 + i * (row - SHIFT + SHIFT * Math.SQRT2);
  const a = at(Math.min(from, to));
  const b = at(Math.max(from, to));
  return (
    <svg ref={ref} className="metro__track" aria-hidden="true">
      {row > 0 && (
        <>
          <path className="metro__sleepers" d={d} />
          <path className="metro__rails" d={d} />
          <path className="metro__bed" d={d} />
          {/* the stretch from where you are to where you're pointing is live */}
          <path className="metro__live" d={d} style={{ strokeDasharray: `0 ${a} ${b - a} 9999` }} />
          {Array.from({ length: count }, (_, i) => (
            <g key={i} className="metro__stop" data-aim={i === to} data-here={i === from}>
              <path d={`M${x(i)} ${y(i)}H70`} />
              <path
                className="metro__node"
                d={`M${x(i) - 4} ${y(i) - 9}h8l5 5v8l-5 5h-8l-5-5v-8z`}
              />
            </g>
          ))}
          {/* three cars: dashes on the same path, so they take the bends with it */}
          <path className="metro__train" d={d} style={{ strokeDashoffset: 23 - at(to) }} />
        </>
      )}
    </svg>
  );
}

interface Props {
  stations: Station[];
  activeId: string;
  /** a page is open, rather than a place in the city: its station is lit, none of the station's parts are */
  onPage: boolean;
  onNavigate: (id: string, href: string) => void;
  links: { label: string; href: string }[];
}

const holds = (s: Station, id: string) =>
  s.id === id || (typeof s.about !== 'string' && s.about.some((p) => p.id === id));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function MetroMenu({ stations, activeId, onPage, onNavigate, links }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const started = useRef(false);
  const [open, setOpen] = useState(false);
  const [aim, setAim] = useState<string | null>(null);
  const menuId = useId();
  const close = useCallback(() => setOpen(false), []);
  const to = Math.max(
    0,
    stations.findIndex((s) => holds(s, aim ?? activeId)),
  );
  const at = stations[to];
  const here = Math.max(
    0,
    stations.findIndex((s) => holds(s, activeId)),
  );

  // open and close: each starts from wherever the other had got to
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || (!open && !started.current)) return;
    started.current = true;
    const q = gsap.utils.selector(el);
    const wrap = q('.metro__wrap');
    const signs = q('.metro__sign');
    const trails = q('.metro__trail');
    timeline.current?.kill();
    const tl = gsap.timeline({ defaults: { overwrite: 'auto' } });
    timeline.current = tl;
    if (open) {
      if (getComputedStyle(wrap[0]).display === 'none') {
        gsap.set(menu.current, { xPercent: 100 });
        gsap.set(q('.metro__overlay'), { autoAlpha: 0 });
        gsap.set(trails, { x: (i: number) => -160 - i * 140, opacity: 1 });
        gsap.set(signs, { opacity: 0 });
        gsap.set(q('.metro__track'), { clipPath: 'inset(0% 0% 100% 0%)' });
      }
      gsap.set(wrap, { display: 'block' });
      tl.to(q('.metro__overlay'), { autoAlpha: 1, duration: 0.4 }, 0)
        .to(menu.current, { xPercent: 0, duration: 0.85, ease: 'expo.out' }, 0)
        .to(trails, { x: 0, duration: 1.05, stagger: 0.08, ease: 'expo.out' }, 0.05)
        .to(
          q('.metro__track'),
          { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.8, ease: 'power2.inOut' },
          0.2,
        )
        // the signs strike like neon: a flash, a drop, then on
        .to(
          signs,
          {
            keyframes: { opacity: [0, 0.9, 0.25, 1] },
            duration: 0.32,
            stagger: 0.06,
            ease: 'none',
          },
          0.35,
        );
      menu.current?.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true });
    } else {
      tl.to(menu.current, { xPercent: 100, duration: 0.5, ease: 'power3.in' }, 0)
        .to(trails, { x: (i: number) => -60 - i * 50, duration: 0.5, ease: 'power3.in' }, 0)
        .to(q('.metro__overlay'), { autoAlpha: 0, duration: 0.4 }, 0.15)
        .set(wrap, { display: 'none' });
      if (el.contains(document.activeElement)) toggle.current?.focus({ preventScroll: true });
    }
    if (reduced()) tl.progress(1);
  }, [open]);

  useEffect(() => () => void timeline.current?.kill(), []);

  // while it is open the page underneath stays where it is, and Escape closes it
  useEffect(() => {
    const el = root.current;
    if (!open || !el) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation(); // the menu only: the page under it stays open
      close();
    };
    const hold = (e: Event) => {
      const m = menu.current;
      const scrolls = m && m.contains(e.target as Node) && m.scrollHeight > m.clientHeight;
      if (!scrolls) e.preventDefault();
    };
    addEventListener('keydown', onKey, true);
    el.addEventListener('wheel', hold, { passive: false });
    el.addEventListener('touchmove', hold, { passive: false });
    return () => {
      removeEventListener('keydown', onKey, true);
      el.removeEventListener('wheel', hold);
      el.removeEventListener('touchmove', hold);
    };
  }, [open, close]);

  const onKeyDown = (e: KeyboardEvent) => {
    // Space on the button is the button's, not the page's
    if ((!open && e.key !== ' ') || e.key === 'Escape') return;
    e.stopPropagation();
    if (!open) return;
    const el = root.current!;
    if (e.key === 'Tab') {
      const stops = [...el.querySelectorAll<HTMLElement>('button, a[href]')];
      const i = stops.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      stops[(i + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
      return;
    }
    const stops = [...el.querySelectorAll<HTMLElement>('.metro__stations a')];
    const i = stops.indexOf(document.activeElement as HTMLElement);
    const next = {
      ArrowDown: i + 1,
      ArrowUp: i < 0 ? stops.length - 1 : i - 1,
      Home: 0,
      End: stops.length - 1,
    }[e.key];
    if (next !== undefined) {
      e.preventDefault();
      stops[(next + stops.length) % stops.length].focus();
    } else if (
      e.key === 'PageDown' ||
      e.key === 'PageUp' ||
      (e.key === ' ' && e.target !== toggle.current)
    )
      e.preventDefault();
  };

  const follow = (e: MouseEvent, id: string, href: string) => {
    // a new tab or window is still the browser's business
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    close();
    onNavigate(id, href);
  };

  return (
    <div
      ref={root}
      className="metro"
      data-ui
      data-open={open}
      onKeyDown={onKeyDown}
      style={{ '--light': at.light } as React.CSSProperties}
    >
      <div className="metro__wrap">
        <div className="metro__overlay" onClick={close} />
        <nav ref={menu} id={menuId} className="metro__menu" aria-label="Main menu" tabIndex={-1}>
          <span className="metro__trail metro__trail--a" aria-hidden="true" />
          <span className="metro__trail metro__trail--b" aria-hidden="true" />
          <div className="metro__body">
            <p className="metro__board" aria-hidden="true">
              <span key={at.id}>Line 7 ▸ {at.label}</span>
            </p>

            <svg className="metro__art" viewBox="0 0 400 400" aria-hidden="true">
              {stations.map((s) => (
                <g key={s.id} className={`art art--${s.id}`} data-on={open && s.id === at.id}>
                  {ART[s.id]}
                </g>
              ))}
            </svg>

            <div className="metro__route">
              <Track count={stations.length} from={here} to={to} />
              <ul
                className="metro__stations"
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) setAim(null);
                }}
              >
                {stations.map((s) => (
                  <li
                    key={s.id}
                    className="metro__row metro__sign"
                    data-aim={s.id === at.id}
                    style={{ '--light': s.light } as React.CSSProperties}
                    onFocus={() => setAim(s.id)}
                    // the pointer carries the focus with it, so there is only ever one destination
                    onMouseEnter={(e) =>
                      e.currentTarget.querySelector('a')!.focus({ preventScroll: true })
                    }
                    onMouseLeave={() => open && menu.current?.focus({ preventScroll: true })}
                  >
                    <a
                      href={s.href}
                      className="metro__station"
                      aria-current={holds(s, activeId) ? (onPage ? 'page' : 'location') : undefined}
                      onClick={(e) => follow(e, s.id, s.href)}
                    >
                      {s.label}
                    </a>
                    {typeof s.about === 'string' ? (
                      <p className="metro__about">{s.about}</p>
                    ) : (
                      <p className="metro__about">
                        {s.about.map((p) => (
                          <a
                            key={p.id}
                            href={p.href}
                            aria-current={!onPage && p.id === activeId ? 'location' : undefined}
                            onClick={(e) => follow(e, p.id, p.href)}
                            onMouseEnter={(e) => e.currentTarget.focus({ preventScroll: true })}
                          >
                            {p.label}
                          </a>
                        ))}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <ul className="metro__links">
              {links.map((l) => (
                <li key={l.href} className="metro__sign">
                  <a href={l.href} target="_blank" rel="noreferrer">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      </div>

      <button
        ref={toggle}
        type="button"
        className="metro__toggle"
        aria-label={open ? 'Close menu' : 'Menu'}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="metro__toggle-text" aria-hidden="true">
          {open ? 'Close' : 'Menu'}
        </span>
        {/* the train's doors: shut, and drawn apart while the menu is open */}
        <svg viewBox="0 0 22 16" aria-hidden="true">
          <path d="M1 1h20v14H1z" />
          <path className="metro__door metro__door--l" d="M4 4h6v11H4z" />
          <path className="metro__door metro__door--r" d="M12 4h6v11h-6z" />
        </svg>
      </button>
    </div>
  );
}
