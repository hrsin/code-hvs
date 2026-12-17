import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { board, fitted, type Board } from '@core/city/action/flap';
import './Flaps.css';

/**
 * The words on a button, on a departure board. `texts` are all it will ever show, its label first: the board is as
 * long as the longest. It is only a picture: the button gives its own name.
 */
export function Flaps({ texts, show }: { texts: string[]; show: string }) {
  const el = useRef<HTMLSpanElement>(null);
  const running = useRef<Board | null>(null);
  const size = Math.max(...texts.map((t) => [...t].length));
  const label = texts[0]!;
  // React draws the first word; from then on the board turns the letters itself
  const [first] = useState(() => fitted(show, size));

  useEffect(() => {
    running.current = board([...el.current!.querySelectorAll('i')]);
    return () => running.current?.stop();
  }, []);
  useEffect(() => running.current?.show(show), [show]);

  // a narrow board breaks between the label's words
  const words: number[][] = [[]];
  first.forEach((_, i) => {
    words.at(-1)!.push(i);
    if (label[i] === ' ') words.push([]);
  });
  return (
    <span ref={el} className="flaps" aria-hidden="true" style={{ '--n': size } as CSSProperties}>
      {words.map((word) => (
        <span key={word[0]}>
          {word.map((i) => (
            <i key={i}>{first[i]}</i>
          ))}
        </span>
      ))}
    </span>
  );
}
