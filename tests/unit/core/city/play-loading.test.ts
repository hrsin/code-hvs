// @vitest-environment jsdom
/** Asking to fly while the rest of the city is not there yet, and changing one's mind (ADR-132). */
import { Group, PerspectiveCamera } from 'three/webgpu';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Scroller } from '@core/city/halcyon/camera/scroll';
import type { Timeline } from '@core/city/halcyon/camera/timeline';
import type { Job } from '@core/city/halcyon/city/later';
import { Play } from '@core/city/halcyon/play';
import type { PlayInfo } from '@core/city/halcyon/play-types';
import type { World } from '@core/city/halcyon/world';

let play: Play | null = null;
afterEach(() => play?.dispose());

/** A visitor at rest at the first stop, in a city whose rest is built by `jobs`. */
function visit(jobs: Job[]) {
  const told: PlayInfo[] = [];
  const w = {
    cam: new PerspectiveCamera(),
    cars: [{ group: new Group(), thrust: { value: 0 } }],
    quality: { route: true },
    gates: { group: new Group(), open: vi.fn() },
    edge: { group: new Group(), hide: vi.fn() },
    block: { later: () => jobs.splice(0), people: { beyond: [] } },
    walls: () => ({ prepare: function* () {}, solids: 1, free: () => true }),
    grown: vi.fn(),
  } as unknown as World;
  const scroll = { resting: true, paused: false } as unknown as Scroller;
  const canvas = document.createElement('canvas');
  play = new Play(w, canvas, scroll, {} as Timeline, (i) => told.push(i));
  return { play, told };
}
const escape = (): void => {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true }));
};
const settle = (): Promise<void> => new Promise((f) => setTimeout(f, 20));

describe('asking to fly while the rest of the city is loaded', () => {
  it('takes off when it is there', async () => {
    const { play, told } = visit([() => {}]);
    await play.fly(0);
    expect(play.mode).toBe('flight');
    expect(told[0]).toMatchObject({ mode: 'scroll', loading: 0 });
  });

  it('stays on the page once called off', async () => {
    const { play, told } = visit([() => {}]);
    const asked = play.fly(0);
    escape();
    await asked;
    expect(play.mode).toBe('scroll');
    expect(told.at(-1)).toEqual({ mode: 'scroll', speed: 0 });
  });

  it('takes off when asked again before the load that was called off has stopped', async () => {
    const job = vi.fn();
    const { play, told } = visit([job]);
    const first = play.fly(0);
    escape();
    const second = play.fly(0);
    expect(told.at(-1)).toMatchObject({ loading: 0 }); // the panel is back at once
    await Promise.all([first, second]);
    expect(play.mode).toBe('flight');
    expect(job).toHaveBeenCalledTimes(1);
  });

  it('follows the last word, however often the visitor changes their mind', async () => {
    const { play, told } = visit([() => {}]);
    for (let i = 0; i < 3; i++) {
      void play.fly(0);
      escape();
    }
    await settle();
    expect(play.mode).toBe('scroll');
    expect(told.at(-1)).toEqual({ mode: 'scroll', speed: 0 });
    await play.fly(0);
    expect(play.mode).toBe('flight');
  });

  it('takes one request at a time, and another after one that failed', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    let bad = true;
    const job = vi.fn(() => {
      if (bad) throw new Error('no memory');
    });
    const { play, told } = visit([job]);
    await Promise.all([play.fly(0), play.fly(0), play.photo()]);
    expect(job).toHaveBeenCalledTimes(1);
    expect(told.at(-1)).toMatchObject({ failed: true });
    bad = false;
    await play.fly(0);
    expect(play.mode).toBe('flight');
    log.mockRestore();
  });
});
