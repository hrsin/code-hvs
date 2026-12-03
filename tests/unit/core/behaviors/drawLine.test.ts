import { afterEach, describe, expect, it, vi } from 'vitest';
import { el, setupBehaviorTest } from '../../helpers/behavior';

type Self = { progress: number };
const st = vi.hoisted(() => ({
  opts: null as null | {
    start: string;
    end: string;
    onUpdate: (s: Self) => void;
    onRefresh: (s: Self) => void;
  },
  kill: vi.fn(),
}));
vi.mock('gsap', () => ({ gsap: { registerPlugin: () => {} } }));
vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {
    create: (o: NonNullable<typeof st.opts>) => {
      st.opts = o;
      return { kill: st.kill };
    },
  },
}));

const drawLine = await import('@core/behaviors/drawLine');

let ctx: ReturnType<typeof setupBehaviorTest>;
afterEach(() => {
  ctx?.teardown();
  st.opts = null;
  st.kill.mockReset();
});

const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;

describe('drawLine', () => {
  it('nodeFractions measures along the longer side of the line', () => {
    const vertical = rect(10, 100, 2, 400);
    expect(drawLine.nodeFractions(vertical, [rect(0, 90, 20, 20), rect(0, 290, 20, 20)])).toEqual([
      0, 0.5,
    ]);
    const horizontal = rect(0, 50, 1000, 2);
    expect(drawLine.nodeFractions(horizontal, [rect(990, 40, 20, 20)])).toEqual([1]);
    expect(drawLine.nodeFractions(rect(0, 0, 0, 0), [rect(5, 5, 1, 1)])).toEqual([0]);
  });

  it('draws with scroll progress, marks reached nodes both ways, cleans up', () => {
    ctx = setupBehaviorTest();
    const root = el(
      '<ol><svg><line data-draw-line></line><line data-draw-line></line></svg>' +
        '<li><span data-draw-node></span></li><li><span data-draw-node></span></li>' +
        '<li><span data-draw-node></span></li></ol>',
    );
    const [hidden, line] = root.querySelectorAll('[data-draw-line]');
    hidden!.getBoundingClientRect = () => rect(0, 0, 0, 0); // the other layout's line
    line!.getBoundingClientRect = () => rect(0, 0, 900, 2);
    const nodes = [...root.querySelectorAll<HTMLElement>('[data-draw-node]')];
    nodes.forEach((n, i) => (n.getBoundingClientRect = () => rect(i * 450 - 5, -5, 10, 10)));

    const cleanup = drawLine.attach(root, {});
    expect(root.style.getPropertyValue(drawLine.PROGRESS_VAR)).toBe('0.0000');
    expect(nodes[0]!.hasAttribute(drawLine.REACHED_ATTR)).toBe(true); // at the very start
    expect(nodes[1]!.hasAttribute(drawLine.REACHED_ATTR)).toBe(false);

    st.opts!.onUpdate({ progress: 0.6 });
    expect(root.style.getPropertyValue(drawLine.PROGRESS_VAR)).toBe('0.6000');
    expect(nodes.map((n) => n.hasAttribute(drawLine.REACHED_ATTR))).toEqual([true, true, false]);
    st.opts!.onUpdate({ progress: 1 });
    expect(nodes[2]!.hasAttribute(drawLine.REACHED_ATTR)).toBe(true);
    st.opts!.onUpdate({ progress: 0.2 }); // scrolling back up undraws
    expect(nodes.map((n) => n.hasAttribute(drawLine.REACHED_ATTR))).toEqual([true, false, false]);

    cleanup();
    expect(st.kill).toHaveBeenCalledOnce();
    expect(root.style.getPropertyValue(drawLine.PROGRESS_VAR)).toBe('');
    expect(nodes.some((n) => n.hasAttribute(drawLine.REACHED_ATTR))).toBe(false);
  });

  it('does nothing under reduced motion (the CSS default is a complete line)', () => {
    ctx = setupBehaviorTest({ reduced: true });
    const root = el('<ol><svg><line data-draw-line></line></svg></ol>');
    drawLine.attach(root, {})();
    expect(st.opts).toBeNull();
    expect(root.getAttribute('style')).toBeNull();
  });
});
