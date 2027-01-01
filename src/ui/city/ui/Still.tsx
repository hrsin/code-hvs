import { useEffect, useState } from 'react';
import { hasFinePointer } from '@core/utils/media';
import { FILMS } from '../films';
import { useMood } from './theme';

/** the pictures' names for the city's stops, in SECTION_IDS' order */
const STOPS = ['hero', 'experience', 'projects', 'skills', 'contact'] as const;

/** ms before the other stops' pictures are fetched: what is on the page comes first */
const AHEAD = 2500;

/**
 * The city as a picture: of the section being read, at the visitor's time of day. Under the page until the city is
 * built (`under`), or in its place. `onShown`: the first one is there.
 */
export function Still({
  at,
  under = false,
  onShown,
}: {
  at: number;
  under?: boolean;
  onShown?: () => void;
}) {
  const mood = useMood();
  const [shape] = useState(() => (hasFinePointer() ? 'wide' : 'tall'));
  const address = (stop: string) => `/stills/${stop}-${mood}-${shape}.webp`;
  const url = address(STOPS[at]!);
  // the one on show and the one before it: the new one fades in over the old, once it is there
  const [shown, setShown] = useState([url]);
  useEffect(() => {
    let off = false;
    const next = new Image();
    next.src = url;
    const show = () => {
      if (off) return;
      setShown((s) => (s.at(-1) === url ? s : [...s.filter((u) => u !== url).slice(-1), url]));
      onShown?.();
    };
    next.decode().then(show, () => {}); // a picture that fails leaves the last one
    return () => void (off = true);
  }, [url, onShown]);
  // under a film: whoever jumps to a stop whose clip is not there yet sees its picture at once
  useEffect(() => {
    if (!under || !FILMS.length) return;
    const id = setTimeout(() => STOPS.forEach((s) => (new Image().src = address(s))), AHEAD);
    return () => clearTimeout(id);
  }, [under, mood, shape]);
  return shown.map((u, i) => (
    <div
      key={u}
      className={`still ${under ? 'still--under' : ''} ${i ? 'still--next' : ''}`}
      style={{ '--still': `url(${u})` } as React.CSSProperties}
      aria-hidden="true"
    />
  ));
}
