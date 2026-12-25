import { useEffect, useRef, type CSSProperties } from 'react';
import { fitLines } from '@core/city/type/fit';
import { playAct, type Act } from '@core/city/type/acts';
import { useArrived } from './effects';
import './headline.css';

const FACE = "900 100px 'Archivo Variable'";
const narrow = matchMedia('(max-width: 760px), (max-aspect-ratio: 9/10)');

type Props = {
  as: 'h1' | 'h2';
  /** a line to an entry */
  lines: readonly string[];
  /** the tallest its letters may be, as a share of the window's height: beside the picture, and on a narrow screen */
  max: readonly [wide: number, narrow: number];
  /** letters that move by themselves, instead of the lines opening to their width */
  act?: Extract<Act, 'stack' | 'wave'>;
};

/** A large headline (ADR-104). Each line fills the column, and opens from narrow to wide as its section arrives. */
export function Headline({ as: As, lines, max, act }: Props) {
  const el = useRef<HTMLHeadingElement>(null);
  const on = useArrived();
  const [wide, small] = max;

  useEffect(() => {
    const h = el.current!;
    const rows = [...h.querySelectorAll<HTMLElement>('.headline__line')];
    let widths: number[] = []; // at 100px: they only change with the face
    let gone = false;
    const fit = () => {
      if (gone || !h.clientWidth) return; // shut away: measured when it is shown
      if (!widths.length) {
        h.dataset.measured = 'no';
        widths = rows.map((r) => r.offsetWidth);
        delete h.dataset.measured;
      }
      const sizes = fitLines(widths, h.clientWidth, innerHeight * (narrow.matches ? small : wide));
      rows.forEach((r, i) => r.style.setProperty('--size', `${sizes[i]!.toFixed(2)}px`));
    };
    fit();
    void document.fonts.load(FACE).then(
      () => {
        widths = [];
        fit();
      },
      () => {}, // it stays in the face there is
    );
    const ro = new ResizeObserver(fit);
    ro.observe(h);
    addEventListener('resize', fit); // its height counts too
    return () => {
      gone = true;
      ro.disconnect();
      removeEventListener('resize', fit);
    };
  }, [lines, wide, small]);

  useEffect(() => {
    if (!on || !act) return;
    const stops = [...el.current!.querySelectorAll<HTMLElement>('.headline__line')].map((l) =>
      playAct(l, act),
    );
    return () => stops.forEach((s) => s());
  }, [on, act]);

  return (
    <As
      ref={el}
      className="headline"
      aria-label={lines.join(' ')}
      data-on={on}
      data-opens={!act || undefined}
    >
      {lines.map((line, i) => (
        <span
          key={line}
          className="headline__line"
          style={{ '--i': i } as CSSProperties}
          aria-hidden="true"
        >
          {act ? Array.from(line, (c, j) => (c === ' ' ? ' ' : <i key={j}>{c}</i>)) : line}
        </span>
      ))}
    </As>
  );
}
