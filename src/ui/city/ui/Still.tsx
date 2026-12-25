import { useEffect, useState } from 'react';
import { hasFinePointer } from '@core/utils/media';
import { useMood } from './theme';

/** the pictures' names for the city's stops, in SECTION_IDS' order */
const STOPS = ['hero', 'experience', 'projects', 'skills', 'contact'] as const;

/**
 * The city as a picture: of the section being read, at the visitor's time of day. Under the page until the city is
 * built (`under`), or in its place. `arriving`: the first one is taken above the clouds, where the way in begins.
 */
export function Still({
  at,
  under = false,
  arriving = false,
}: {
  at: number;
  under?: boolean;
  arriving?: boolean;
}) {
  const mood = useMood();
  const [shape] = useState(() => (hasFinePointer() ? 'wide' : 'tall'));
  const stop = arriving && at === 0 ? 'arrival' : STOPS[at]!;
  const url = `/stills/${stop}-${mood}-${shape}.webp`;
  // the one on show and the one before it: the new one fades in over the old, once it is there
  const [shown, setShown] = useState([url]);
  useEffect(() => {
    let off = false;
    const next = new Image();
    next.src = url;
    const show = () =>
      off ||
      setShown((s) => (s.at(-1) === url ? s : [...s.filter((u) => u !== url).slice(-1), url]));
    next.decode().then(show, () => {}); // a picture that fails leaves the last one
    return () => void (off = true);
  }, [url]);
  return shown.map((u, i) => (
    <div
      key={u}
      className={`still ${under ? 'still--under' : ''} ${i ? 'still--next' : ''}`}
      style={{ '--still': `url(${u})` } as React.CSSProperties}
      aria-hidden="true"
    />
  ));
}
