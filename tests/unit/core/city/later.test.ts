/** Which parts of the city the first load leaves out (ADR-123). */
import { Box3, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { type Job, nowOrLater, shownFrom } from '@core/city/halcyon/city/later';
import { behind } from '@core/city/halcyon/city/route';
import type { Path } from '@core/city/halcyon/camera/path';
import type { Pose } from '@core/city/halcyon/camera/path-types';

const box = (x: number, y = 0): Box3 =>
  new Box3(new Vector3(x, y, -10), new Vector3(x + 20, y + 100, 10));

describe('what the page’s route shows', () => {
  const shown = shownFrom([new Vector3(0, 50, 0), new Vector3(5, 50, 0)]);
  it('is what lies within reach of any point of it, with room to spare', () => {
    expect(shown(box(300), 320)).toBe(true);
    expect(shown(box(340), 320)).toBe(true); // 335 m off: the camera sways and glides
    expect(shown(box(370), 320)).toBe(false);
    expect(shown(box(-350), 320)).toBe(true);
  });
  it('counts height, and a camera inside the box as no distance at all', () => {
    expect(shown(box(0, 500), 320)).toBe(false);
    expect(shown(box(-5), 0)).toBe(true);
  });
  it('is everything with a reach that has no end', () => {
    expect(shown(box(1e5), Infinity)).toBe(true);
  });
});

describe('the camera behind a stop, while the opening draws it forward', () => {
  it('has points along its gaze, away from what it looks at', () => {
    const path = {
      duration: 1,
      at: (_: number, p: Pose) => {
        p.pos.set(1, 2, 3);
        p.turn.identity(); // looks along -z
      },
    } as unknown as Path;
    const points = behind([path], 12);
    expect(points.map((p) => p.toArray())).toEqual([
      [1, 2, 8],
      [1, 2, 13],
      [1, 2, 18],
    ]);
  });
});

describe('a part of the city', () => {
  it('is built now if it is shown, and otherwise only when its job is done', () => {
    const later: Job[] = [];
    const did: string[] = [];
    for (const [name, now] of [
      ['near', true],
      ['far', false],
    ] as const) {
      const steps = [
        ...nowOrLater(
          now,
          function* () {
            yield;
            did.push(name);
          },
          later,
        ),
      ];
      expect(steps).toHaveLength(now ? 1 : 0);
    }
    expect(did).toEqual(['near']);
    for (const job of later) for (const _ of job() ?? []);
    expect(did).toEqual(['near', 'far']);
  });
});
