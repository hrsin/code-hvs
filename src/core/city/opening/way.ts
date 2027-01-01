interface Box {
  left: number;
  top: number;
  width: number;
}

const ease = (v: number): number => {
  const k = Math.min(1, Math.max(0, v));
  return k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
};
const STEPS = 30;

/**
 * The way of a word of the name from the gates to the headline, where the words stand one under another: the first comes
 * down last and the others first, so that they pass below it and never through it. As keyframes of even pace: down and
 * across keep a time of their own.
 */
export function wordWay(from: Box, to: Box, first: boolean): Keyframe[] {
  const grown = to.width / from.width;
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS;
    const [late, early] = [ease((t - 0.15) / 0.85), ease(t / 0.7)];
    const x = first ? ease(t) : late;
    const y = first ? late : early;
    const move = `translate(${((to.left - from.left) * x).toFixed(2)}px, ${((to.top - from.top) * y).toFixed(2)}px)`;
    return { transform: `${move} scale(${(1 + (grown - 1) * x).toFixed(4)})` };
  });
}
