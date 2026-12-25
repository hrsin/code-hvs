import { carParts } from '../cruiser-shape';
import type { Detail, Shape } from './parts';
/** MONARCH. The finned cruiser from the earlier build, now one old-timer among many. */
export function monarch(lod: Detail): Shape {
  const { roof, ...rest } = carParts([1, 0.22, 0.08][lod]!);
  return {
    parts: { ...rest, second: roof },
    heads: [
      { p: [0.86, 0.55, -3.45], size: 2 },
      { p: [-0.86, 0.55, -3.45], size: 2 },
    ],
    tails: [
      { p: [1.1, 0.56, 3.75], size: 1.5 },
      { p: [-1.1, 0.56, 3.75], size: 1.5 },
    ],
    seams: [-1.25, 0.1, 1.35],
    wear: 0.12,
    plate: [0, 0.42, 3.03],
    flash: false,
    blackout: false,
    length: 7,
  };
}
