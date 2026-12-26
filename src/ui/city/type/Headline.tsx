import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { fitLines } from '@core/city/type/fit';
import { playAct, type Act } from '@core/city/type/acts';
import { useArrived } from './effects';
import './headline.css';
import { media } from '@core/city/media';

/** as headline.css sets it, at 100px */
const FACE = "900 expanded 100px 'Archivo Variable', 'Arial Black', sans-serif";
const TRACKING = -3.5;
/**
 * How wide a line is at 100px. On a canvas, and not in the page: lines that grow for a moment, only to be measured, move
 * the reader's place. Letters that move by themselves stand apart, without kerning.
 */
function widthOf(line: string, apart: boolean): number {
  const pen = document.createElement('canvas').getContext('2d')!;
  pen.font = FACE;
  const parts = apart ? [...line] : [line];
  return parts.reduce((sum, p) => sum + pen.measureText(p).width, line.length * TRACKING);
}

const narrow = media('(max-width: 760px), (max-aspect-ratio: 9/10)');

type Props = {
  as: 'h1' | 'h2';
  /** a line to an entry */
  lines: readonly string[];
  /** the tallest its letters may be, as a share of the window's height: beside the picture, and on a narrow screen */
  max: readonly [wide: number, narrow: number];
  /** letters that move by themselves, instead of the lines opening to their width */
  act?: Extract<Act, 'stack' | 'wave'>;
};

/** A large headline (ADR-105). Each line fills the column, and opens from narrow to wide as its section arrives. */
export function Headline({ as: As, lines, max, act }: Props) {
  const el = useRef<HTMLHeadingElement>(null);
  const on = useArrived();
  const [wide, small] = max;

  // before it is painted: fitted afterwards, everything around it would move
  useLayoutEffect(() => {
    const h = el.current!;
    const rows = [...h.querySelectorAll<HTMLElement>('.headline__line')];
    let widths: number[] | null = null; // they only change with the face
    let gone = false;
    const fit = () => {
      if (gone || !h.clientWidth) return; // shut away: fitted when it is shown
      const capitals = getComputedStyle(h).textTransform === 'uppercase';
      widths ??= lines.map((l) => widthOf(capitals ? l.toUpperCase() : l, !!act));
      // a hair less than there is: some systems set the letters a little wider in the page than on the canvas
      const sizes = fitLines(
        widths,
        h.clientWidth * 0.995,
        innerHeight * (narrow.matches ? small : wide),
      );
      rows.forEach((r, i) => r.style.setProperty('--size', `${sizes[i]!.toFixed(2)}px`));
    };
    fit();
    // its letters without the spaces: every file of the face has one, and all would come
    void document.fonts.load(FACE, lines.join('').replace(/\s/g, '')).then(
      () => {
        widths = null;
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
  }, [lines, wide, small, act]);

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
