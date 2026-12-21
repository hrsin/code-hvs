import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { runMatrixKey, still, type MatrixKey as Handle } from '@core/city/action/matrix/run';
import './MatrixKey.css';

export interface MatrixKeyRef {
  press(first: string, second?: string, rate?: number): boolean;
  setFocus(on: boolean): void;
}

/**
 * The face of every button of the site that goes somewhere or sends something: a dark key whose label is a dot
 * grid, with digital rain round the pointer and a decode on a press (core/city/action/matrix). It is only a
 * picture: the button gives its own name.
 */
export const MatrixKey = forwardRef<MatrixKeyRef, { label: string }>(function MatrixKey(
  { label },
  ref,
) {
  const cv = useRef<HTMLCanvasElement>(null);
  const run = useRef<Handle | null>(null);

  useEffect(() => {
    const canvas = cv.current!;
    run.current = runMatrixKey(canvas.parentElement!, canvas, {
      label,
      still: () => still.matches,
    });
    return () => run.current?.dispose();
    // built once; a new label is passed on below
  }, []);
  useEffect(() => run.current?.setLabel(label), [label]);
  useImperativeHandle(ref, () => ({
    press: (first, second, rate) => run.current?.press(first, second, rate) ?? false,
    setFocus: (on) => run.current?.setFocus(on),
  }));

  return (
    <>
      <span className="keyed__text" aria-hidden="true">
        {label}
      </span>
      <canvas ref={cv} className="keyed__cv" aria-hidden="true" />
    </>
  );
});
