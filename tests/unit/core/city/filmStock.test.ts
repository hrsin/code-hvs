/** Clips fetched ahead (film/larder.ts), and the eye kept on the one that plays (film/watch.ts). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Larder } from '@core/city/film/larder';
import { Watch } from '@core/city/film/watch';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('the larder', () => {
  /** What is on the line now, by its address. */
  let line: Map<string, { come(size: number): Promise<void>; fail(): Promise<void> }>;
  let asked: string[];
  let freed: string[];
  const heard = vi.fn();
  let playing = '';
  let larder: Larder;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['performance'] });
    heard.mockClear();
    [line, asked, freed, playing] = [new Map(), [], [], ''];
    vi.stubGlobal('fetch', (url: string, { signal }: { signal: AbortSignal }) => {
      asked.push(url);
      return new Promise((ok, no) => {
        const settle = async (then: () => void) => {
          line.delete(url);
          then();
          for (let i = 0; i < 9; i++) await Promise.resolve();
        };
        signal.addEventListener('abort', () => void settle(() => no(signal.reason as Error)));
        line.set(url, {
          come: (size) =>
            settle(() => ok({ ok: true, blob: () => Promise.resolve({ size, name: url }) })),
          fail: () => settle(() => ok({ ok: false, status: 404 })),
        });
      });
    });
    vi.spyOn(URL, 'createObjectURL').mockImplementation(
      (b) => `blob:${(b as unknown as { name: string }).name}`,
    );
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation((u) => void freed.push(u));
    larder = new Larder(heard, (src) => src === playing);
  });
  afterEach(() => vi.restoreAllMocks());

  it('fetches one after another, in the order wanted, and has them in memory', async () => {
    larder.want(['a', 'b']);
    expect([[...line.keys()], larder.busy, larder.at('a')]).toEqual([['a'], true, undefined]);
    await line.get('a')!.come(1);
    expect([[...line.keys()], larder.at('a')]).toEqual([['b'], 'blob:a']);
    await line.get('b')!.come(1);
    larder.want(['b', 'a']);
    expect([asked, larder.busy]).toEqual([['a', 'b'], false]);
  });

  it('calls off what is not wanted any more, and may be asked for it again', async () => {
    larder.want(['a', 'b']);
    larder.want(['c', 'a']); // still wanted, only later: what has begun is finished
    expect([...line.keys()]).toEqual(['a']);
    larder.want(['c']);
    for (let i = 0; i < 9; i++) await Promise.resolve();
    expect([...line.keys()]).toEqual(['c']);
    larder.want(['a']);
    for (let i = 0; i < 9; i++) await Promise.resolve();
    expect([...line.keys()]).toEqual(['a']);
  });

  it('asks only once for a clip that is not there, and goes on', async () => {
    larder.want(['gone', 'b']);
    await line.get('gone')!.fail();
    await line.get('b')!.come(1);
    larder.want(['gone']);
    expect(asked).toEqual(['gone', 'b']);
  });

  it('says how fast a clip came, if it was large enough to tell', async () => {
    larder.want(['a', 'b']);
    vi.advanceTimersByTime(1000);
    await line.get('a')!.come(300e3);
    expect(heard).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2000);
    await line.get('b')!.come(5e6);
    expect(heard).toHaveBeenCalledExactlyOnceWith(20); // 40 megabits in 2 s
  });

  it('makes room by what was wanted longest ago, never by what plays or is wanted', async () => {
    for (const u of ['a', 'b', 'c']) {
      larder.want([u]);
      await line.get(u)!.come(39e6);
    }
    larder.want(['a']); // the oldest, and wanted again
    playing = 'blob:b';
    larder.want(['d']);
    await line.get('d')!.come(39e6);
    expect(freed).toEqual(['blob:c']);
    expect(['a', 'b', 'c', 'd'].map((u) => !!larder.at(u))).toEqual([true, true, false, true]);
  });

  it('has room for all that is wanted at once, however much that is', async () => {
    const all = ['a', 'b', 'c', 'd'];
    larder.want(all);
    for (const u of all) await line.get(u)!.come(39e6);
    expect(freed).toEqual([]);
  });

  it('gives everything back at the end', async () => {
    larder.want(['a', 'b']);
    await line.get('a')!.come(1);
    larder.dispose();
    for (let i = 0; i < 9; i++) await Promise.resolve();
    expect([freed, line.size, larder.busy, asked]).toEqual([['blob:a'], 0, false, ['a', 'b']]);
  });
});

describe('the watch', () => {
  const doc = { hidden: false };
  let v: Record<'paused' | 'seeking', boolean> & { readyState: number };
  let pictures: { droppedVideoFrames: number; totalVideoFrames: number };
  let w: Watch;
  let now: number;
  beforeEach(() => {
    doc.hidden = false;
    vi.stubGlobal('document', doc);
    v = { paused: false, seeking: false, readyState: 4 };
    pictures = { droppedVideoFrames: 0, totalVideoFrames: 0 };
    now = 1000;
    w = new Watch();
    w.begin({ ...v, getVideoPlaybackQuality: () => ({ ...pictures }) } as never);
  });
  /** Plays on, and answers with all it said on the way. */
  const play = (seconds: number, drops = 0) => {
    const said: string[] = [];
    for (let t = 0; t < seconds * 60; t++) {
      pictures.totalVideoFrames++;
      if (t % 60 < drops) pictures.droppedVideoFrames++;
      const s = w.look((now += 1000 / 60));
      if (s) said.push(s);
    }
    return said;
  };

  it('is content with a film that runs, and with one bad moment', () => {
    expect(play(12)).toEqual([]);
    expect(play(3, 20)).toEqual([]);
    expect(play(12, 2)).toEqual([]);
  });

  it('says so when the device goes on dropping pictures, but not at once', () => {
    expect(play(4, 20)).toEqual([]);
    expect(play(4, 20)).toEqual(['device']);
  });

  it('does not count what went on while the page was away or the film stood', () => {
    play(3.5, 20);
    w.pause();
    pictures.droppedVideoFrames += 500; // while it caught up
    pictures.totalVideoFrames += 500;
    expect(play(4)).toEqual([]);
    doc.hidden = true;
    expect(play(20, 60)).toEqual([]);
  });

  it('says so when the picture stands still for want of data, all in all', () => {
    const still = { paused: false, seeking: false, readyState: 2 };
    w.begin(still as never);
    expect(play(0.5)).toEqual([]);
    still.readyState = 4;
    expect(play(2)).toEqual([]);
    still.seeking = true; // looking for a place is no stall
    still.readyState = 1;
    expect(play(2)).toEqual([]);
    still.seeking = false;
    expect(play(0.5)).toEqual(['line']);
  });
});
