import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import type { CityMood } from '@core/city/theme';
import './SkySwitch.css';

// The time of day as a window onto this city: its skyline, its two moons, its sun. Sun and moons ride opposite ends
// of one wheel behind the towers, so turning it sets one and raises the other. It is a glass toggle: the view is the
// track, and a round lens slides over it: left for night, the middle for dusk, right for day. A click goes on to the
// next of them in the day's own order; the lens can be dragged, and the arrow keys step.

interface Props {
  defaultMood: CityMood;
  label: string;
  /** the lens is nearer to this one now */
  onTurn: (mood: CityMood) => void;
  /** this one was chosen; said at once, as the page may be left before the lens comes to rest */
  onChange: (mood: CityMood) => void;
}

/** the switch's places, left to right */
const PLACES: readonly CityMood[] = ['night', 'dusk', 'day'];
const NAMES: Record<CityMood, string> = { night: 'Night', dusk: 'Dusk', day: 'Day' };
const END = PLACES.length - 1;
const spot = (m: CityMood) => PLACES.indexOf(m) / END;
const nearest = (p: number) => PLACES[Math.round(p * END)]!;

const STARS = [
  [8, 7],
  [19, 14],
  [29, 5],
  [37, 11],
  [66, 6],
  [74, 16],
  [80, 8],
  [13, 21],
  [58, 14],
];
/** windows: x, y and which of the city's neons */
const WINDOWS: [number, number, string][] = [
  [7, 31, 'a'],
  [7, 35, 'c'],
  [17, 27, 'c'],
  [20, 31, 'b'],
  [17, 35, 'c'],
  [30, 23, 'a'],
  [30, 28, 'a'],
  [33, 33, 'c'],
  [44, 33, 'b'],
  [47, 36, 'c'],
  [55, 26, 'c'],
  [58, 30, 'a'],
  [55, 34, 'b'],
  [69, 29, 'c'],
  [72, 33, 'a'],
  [80, 34, 'b'],
];

function Scenery() {
  return (
    <>
      <rect width="88" height="40" fill="url(#sky-night)" />
      <rect className="sky__day" width="88" height="40" fill="url(#sky-day)" />
      <rect className="sky__dawn" width="88" height="40" fill="url(#sky-dawn)" />
      <g className="sky__night" fill="#fff">
        {STARS.map(([x, y]) => (
          <rect key={x} x={x} y={y} width="1" height="1" />
        ))}
      </g>
      <g className="sky__wheel">
        <circle cx="48" cy="15" r="8.5" fill="#d9d5cf" />
        <path d="M43 12c2-3 6-2 6 0s-3 2-4 3-3-1-2-3zM50 18c2-1 4 0 3 2s-3 1-3-2z" fill="#8f8a8c" />
        <circle cx="66" cy="22" r="3.2" fill="#b9c6d8" />
        <path d="M60.500 24c2 1.500 9-1.500 11-4" fill="none" stroke="#b9c6d8" strokeWidth=".9" />
        <circle cx="40" cy="77" r="12" fill="#ffe2a0" opacity=".35" />
        <circle cx="40" cy="77" r="7.500" fill="#fff3cf" />
      </g>
      <path
        className="sky__far"
        d="M0 40V28h5v-5h6v8h7V20l4-4 4 4v11h8V24h7v9h6V19h6v13h7V22l3-4 3 4v9h6v-5h7v6h5v8z"
      />
      <path
        className="sky__near"
        d="M0 40V33h4v-5h7v6h4V24h8v8h4V20l4-5 4 5v13h7v-3h8v-7h3v-6h1v6h4v12h6V26l7-3v10h4v-3h9v10z"
      />
      <g className="sky__night">
        {WINDOWS.map(([x, y, n]) => (
          <rect
            key={`${x} ${y}`}
            className={`sky__${n}`}
            x={x}
            y={y}
            width="1.600"
            height="1.600"
          />
        ))}
      </g>
    </>
  );
}

/** px the thumb slides; the same number is in SkySwitch.css */
const TRAVEL = 48;

export function SkySwitch({ defaultMood, label, onTurn, onChange }: Props) {
  const el = useRef<HTMLButtonElement>(null);
  const [mood, setMood] = useState(defaultMood);
  const s = useRef({
    p: spot(defaultMood),
    target: spot(defaultMood),
    /** where this turn began: the city changes once the lens is halfway */
    from: spot(defaultMood),
    told: defaultMood,
    chosen: defaultMood,
    raf: 0,
    last: 0,
    held: false,
    x0: 0,
    p0: 0,
    moved: false,
  });
  const cb = useRef({ onTurn, onChange });
  useEffect(() => {
    cb.current = { onTurn, onChange };
  });

  const run = useCallback(() => {
    const m = s.current;
    if (m.raf) return;
    m.last = performance.now();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - m.last) / 1000);
      m.last = now;
      m.p += (m.target - m.p) * (still ? 1 : 1 - Math.exp(-dt * (m.held ? 24 : 5)));
      const there = Math.abs(m.target - m.p) < 0.002;
      if (there) m.p = m.target;
      el.current?.style.setProperty('--p', m.p.toFixed(4));
      el.current?.style.setProperty('--dawn', (4 * m.p * (1 - m.p)).toFixed(3));
      // from night straight to day the city skips dusk; under a finger it follows
      const half = Math.abs(m.p - m.target) <= Math.abs(m.from - m.target) / 2;
      const next = m.held ? nearest(m.p) : half ? nearest(m.target) : m.told;
      if (next !== m.told) cb.current.onTurn((m.told = next));
      if (there) {
        m.raf = 0;
      } else m.raf = requestAnimationFrame(frame);
    };
    m.raf = requestAnimationFrame(frame);
  }, []);
  useEffect(
    () => () => {
      cancelAnimationFrame(s.current.raf);
      s.current.raf = 0;
    },
    [],
  );

  const turn = (to: CityMood) => {
    const m = s.current;
    m.from = m.p;
    m.target = spot(to);
    setMood(to);
    if (to !== m.chosen) cb.current.onChange((m.chosen = to));
    run();
  };
  const step = (by: number) => turn(PLACES[Math.min(END, Math.max(0, PLACES.indexOf(mood) + by))]!);
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    el.current!.setPointerCapture(e.pointerId);
    Object.assign(s.current, { held: true, x0: e.clientX, p0: s.current.p, moved: false });
  };
  const move = (e: PointerEvent) => {
    const m = s.current;
    if (!m.held) return;
    const dx = e.clientX - m.x0;
    if (!m.moved && Math.abs(dx) < 4) return;
    m.moved = true;
    m.target = Math.min(1, Math.max(0, m.p0 + dx / TRAVEL));
    run();
  };
  const up = () => {
    const m = s.current;
    if (!m.held) return;
    m.held = false;
    if (m.moved) turn(nearest(m.target));
  };
  const key = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowUp: 1, End: END, ArrowLeft: -1, ArrowDown: -1, Home: -END }[
      e.key
    ];
    if (by === undefined) {
      if (e.key === ' ' || e.key === 'Enter') e.stopPropagation(); // the click does it; the page must not scroll too
      return;
    }
    e.preventDefault();
    step(by);
  };

  return (
    <button
      ref={el}
      type="button"
      role="slider"
      aria-valuemin={0}
      aria-valuemax={END}
      aria-valuenow={PLACES.indexOf(mood)}
      aria-valuetext={NAMES[mood]}
      aria-label={label}
      title={`${label}: ${NAMES[mood].toLowerCase()}`}
      className="sky"
      style={
        {
          '--p': spot(defaultMood),
          '--dawn': defaultMood === 'dusk' ? 1 : 0,
        } as React.CSSProperties
      }
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
      onClick={() => {
        // a drag has already chosen; day, dusk, night, and round again
        if (s.current.moved) s.current.moved = false;
        else turn(PLACES[(PLACES.indexOf(mood) + END) % PLACES.length]!);
      }}
    >
      <svg className="sky__view" viewBox="0 0 88 40" aria-hidden="true">
        <defs>
          <linearGradient id="sky-night" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#140b2b" />
            <stop offset=".65" stopColor="#4a1a4c" />
            <stop offset="1" stopColor="#8a3a24" />
          </linearGradient>
          <linearGradient id="sky-day" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3f86c2" />
            <stop offset="1" stopColor="#e2d5c2" />
          </linearGradient>
          <linearGradient id="sky-dawn" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7a5a86" stopOpacity="0" />
            <stop offset="1" stopColor="#f08a45" />
          </linearGradient>
        </defs>
        <Scenery />
      </svg>
      <span className="sky__gloss" />
      {/* the thumb is a lens: it shows the same view, larger */}
      <span className="sky__thumb">
        <svg viewBox="0 0 88 40" aria-hidden="true">
          <Scenery />
        </svg>
      </span>
    </button>
  );
}
