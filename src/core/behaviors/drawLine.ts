/**
 * drawLine: an SVG line that draws itself as the element scrolls through the viewport (Brief §8.3
 * "a timeline line that draws as you scroll"), with nodes that pulse once when the line reaches
 * them. The behavior only writes state; CSS does the drawing:
 * - `--draw` (0–1) on the element: lines use `pathLength="1"`, `stroke-dasharray: 1` and
 *   `stroke-dashoffset: calc(1 - var(--draw, 1))`, so without JS (or under reduced motion) the
 *   line is simply complete;
 * - `data-reached` on each node the line has passed (CSS runs a one-shot pulse).
 * Node positions come from layout along the visible line's axis (vertical or horizontal), and are
 * re-measured on ScrollTrigger refresh. Scrubbed, so scrolling back up undraws it.
 * Opts: line (selector of the line boxes, default '[data-draw-line]'), nodes (default
 * '[data-draw-node]'), start / end (ScrollTrigger positions, default 'top 75%' / 'bottom 60%').
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from '../motion/reducedMotion';
import { str } from './opts';
import { noop, type Cleanup } from './types';

export const name = 'drawLine';
export const PROGRESS_VAR = '--draw';
export const REACHED_ATTR = 'data-reached';

export interface DrawLineOpts {
  line: string;
  nodes: string;
  start: string;
  end: string;
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Where each node sits along the line, 0–1 (the line's longer side is its axis). */
export function nodeFractions(line: Box, nodes: readonly Box[]): number[] {
  const vertical = line.height >= line.width;
  const start = vertical ? line.top : line.left;
  const length = vertical ? line.height : line.width;
  return nodes.map((n) => {
    const centre = vertical ? n.top + n.height / 2 : n.left + n.width / 2;
    return length > 0 ? Math.min(Math.max((centre - start) / length, 0), 1) : 0;
  });
}

export function attach(el: HTMLElement, opts: Partial<DrawLineOpts> = {}): Cleanup {
  if (prefersReducedMotion()) return noop;
  const lineSel = str(opts.line, '[data-draw-line]');
  const nodes = [...el.querySelectorAll<HTMLElement>(str(opts.nodes, '[data-draw-node]'))];
  gsap.registerPlugin(ScrollTrigger);

  let fractions: number[] = [];
  const measure = () => {
    // Several lines may exist (one per layout); the visible one has a box.
    const line = [...el.querySelectorAll<Element>(lineSel)]
      .map((l) => l.getBoundingClientRect())
      .find((r) => r.width > 0 || r.height > 0);
    fractions = line
      ? nodeFractions(
          line,
          nodes.map((n) => n.getBoundingClientRect()),
        )
      : [];
  };
  const set = (progress: number) => {
    el.style.setProperty(PROGRESS_VAR, progress.toFixed(4));
    // A small lead so a node lights as the line tip arrives, not after it.
    nodes.forEach((n, i) => {
      const reached = progress + 0.01 >= (fractions[i] ?? 1);
      if (reached !== n.hasAttribute(REACHED_ATTR)) n.toggleAttribute(REACHED_ATTR, reached);
    });
  };

  measure();
  set(0);
  const trigger = ScrollTrigger.create({
    trigger: el,
    start: str(opts.start, 'top 75%'),
    end: str(opts.end, 'bottom 60%'),
    onUpdate: (self) => set(self.progress),
    onRefresh: (self) => {
      measure();
      set(self.progress);
    },
  });

  return () => {
    trigger.kill();
    el.style.removeProperty(PROGRESS_VAR);
    nodes.forEach((n) => n.removeAttribute(REACHED_ATTR));
  };
}
