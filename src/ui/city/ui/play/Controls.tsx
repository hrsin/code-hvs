import type { ReactNode } from 'react';

const Cap = ({ children }: { children: string }) => <kbd className="cap">{children}</kbd>;

/** The mouse, with the button nobody needs to hold left plain. */
const MouseArt = () => (
  <svg className="cap cap--mouse" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="7" y="4" width="10" height="16" rx="5" />
    <path d="M12 7.5v3M3.5 12h-2m1.4-1.6L1.3 12l1.6 1.6M20.5 12h2m-1.4-1.6 1.6 1.6-1.6 1.6" />
  </svg>
);

const KEYS: [string, ReactNode, string][] = [
  ['mouse', <MouseArt key="m" />, 'Mouse points the nose'],
  ['go', [<Cap key="w">W</Cap>, <Cap key="s">S</Cap>], 'Faster, slower, back'],
  ['turn', [<Cap key="a">A</Cap>, <Cap key="d">D</Cap>], 'Turn'],
  ['boost', <Cap key="b">Shift</Cap>, 'Boost'],
  ['view', <Cap key="v">Space</Cap>, 'Change the view'],
  ['lift', [<Cap key="q">Q</Cap>, <Cap key="e">E</Cap>], 'Sink, rise'],
];
const TOUCH = ['Hold to fly', 'Drag to steer', 'Second finger to go faster'];

/** How to fly, shown at first and whenever it is asked for. */
export function Controls({
  touch,
  flipped,
  flip,
}: {
  touch: boolean;
  flipped: boolean;
  flip(on: boolean): void;
}) {
  return (
    <div id="flight-controls">
      <ul className={touch ? 'play__help' : 'play__keys'}>
        {touch
          ? TOUCH.map((t) => <li key={t}>{t}</li>)
          : KEYS.map(([id, caps, text]) => (
              <li key={id}>
                <span className="play__caps">{caps}</span>
                {text}
              </li>
            ))}
      </ul>
      <p className="play__note">Fly through a ring of light to land at its part of the page.</p>
      {!touch && (
        <label className="play__tick">
          <input type="checkbox" checked={flipped} onChange={(e) => flip(e.target.checked)} />
          Mouse up points down
        </label>
      )}
    </div>
  );
}
