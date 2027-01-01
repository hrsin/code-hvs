// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { complete, gsapStub, registry, type FakeTimeline } from '../../helpers/gsapMock';
import { stubMatchMedia } from '../../helpers/dom';

vi.mock('gsap', async () => (await import('../../helpers/gsapMock')).gsapModule());
vi.mock('gsap/CustomEase', async () => (await import('../../helpers/gsapMock')).customEaseModule());

const { pageEnter, pageLeave, overlayWipe, enterTargets, fadeCut } =
  await import('@core/motion/presets');
const { bezierPoints, ease } = await import('@core/motion/easing');

const last = (): FakeTimeline => registry.timelines[registry.timelines.length - 1]!;
const settledWithin = async (p: Promise<void>) => {
  let done = false;
  void p.then(() => (done = true));
  await Promise.resolve();
  await Promise.resolve();
  return done;
};

beforeEach(() => {
  registry.reset();
  vi.clearAllMocks();
  document.body.innerHTML = '<main id="m"><div><h1>T</h1><p>a</p><p>b</p></div></main>';
});
afterEach(() => vi.unstubAllGlobals());

const main = () => document.getElementById('m')!;

describe('easing', () => {
  it('parses token cubic-beziers and maps tokens to registered eases', () => {
    expect(bezierPoints('cubic-bezier(0.16, 1, 0.3, 1)')).toBe('0.16,1,0.3,1');
    expect(bezierPoints('linear')).toBeNull();
    expect(ease('out')).toBe('hvsOut');
    expect(ease('linear')).toBe('none');
  });
});

describe('pageLeave', () => {
  it('fades and slides up; the promise resolves on completion', async () => {
    stubMatchMedia({ reduced: false });
    const h = pageLeave(main());
    const [end] = last().endVars;
    expect(end).toMatchObject({ opacity: 0 });
    expect(end!.y).toBeLessThan(0);
    expect(await settledWithin(h.finished)).toBe(false);
    complete(last());
    expect(await settledWithin(h.finished)).toBe(true);
  });

  it('reduced motion: opacity only, no movement', () => {
    stubMatchMedia({ reduced: true });
    pageLeave(main());
    const [end] = last().endVars;
    expect(end).toMatchObject({ opacity: 0 });
    expect(end).not.toHaveProperty('y');
  });

  it('kill() resolves the promise and restores the content', async () => {
    stubMatchMedia({ reduced: false });
    const h = pageLeave(main());
    h.kill();
    expect(last().killed).toBe(true);
    expect(gsapStub.set).toHaveBeenCalledWith(
      main(),
      expect.objectContaining({ clearProps: expect.any(String) }),
    );
    expect(await settledWithin(h.finished)).toBe(true);
  });

  it('a missing element yields an already settled handle', async () => {
    expect(await settledWithin(pageLeave(null).finished)).toBe(true);
  });
});

describe('pageEnter', () => {
  it('staggers the top blocks and clears inline styles at the end', async () => {
    stubMatchMedia({ reduced: false });
    expect(enterTargets(main()).map((n) => n.tagName)).toEqual(['H1', 'P', 'P']);
    const h = pageEnter(main());
    const tl = last();
    const [, targets, from, to] = tl.calls.find(([m]) => m === 'fromTo')!;
    expect((targets as HTMLElement[]).length).toBe(3);
    expect(from).toMatchObject({ opacity: 0 });
    expect(to).toMatchObject({ opacity: 1, y: 0 });
    expect((to as { stagger: number }).stagger).toBeGreaterThan(0);
    gsapStub.set.mockClear();
    complete(tl);
    expect(gsapStub.set).toHaveBeenCalledWith(expect.any(Array), {
      clearProps: expect.stringContaining('opacity'),
    });
    expect(await settledWithin(h.finished)).toBe(true);
  });

  it('prefers [data-enter] markers', () => {
    main().innerHTML = '<div data-enter>1</div><div><span data-enter>2</span></div>';
    expect(enterTargets(main())).toHaveLength(2);
  });

  it('reduced motion: an opacity fade of the container only', () => {
    stubMatchMedia({ reduced: true });
    pageEnter(main());
    const fromTo = last().calls.find(([m]) => m === 'fromTo')!;
    expect(fromTo[1]).toBe(main());
    expect(fromTo[3]).not.toHaveProperty('y');
  });
});

describe('overlayWipe', () => {
  it('in: clip-path sweep from the left; reverse sweeps from the right', () => {
    stubMatchMedia({ reduced: false });
    const el = document.createElement('div');
    overlayWipe(el, 'in');
    const fwd = last().calls.find(([m]) => m === 'fromTo')!;
    expect(fwd[2]).toEqual({ clipPath: 'inset(0% 100% 0% 0%)' });
    overlayWipe(el, 'in', { reverse: true });
    const back = last().calls.find(([m]) => m === 'fromTo')!;
    expect(back[2]).toEqual({ clipPath: 'inset(0% 0% 0% 100%)' });
    expect(el.dataset.reverse).toBe('true');
  });

  it('out: ends hidden', () => {
    stubMatchMedia({ reduced: false });
    overlayWipe(document.createElement('div'), 'out');
    const set = last()
      .calls.filter(([m]) => m === 'set')
      .pop()!;
    expect(set[2]).toMatchObject({ autoAlpha: 0 });
  });

  it('reduced motion: opacity only, no clip-path', () => {
    stubMatchMedia({ reduced: true });
    overlayWipe(document.createElement('div'), 'in');
    const json = JSON.stringify(last().calls);
    expect(json).not.toContain('clipPath');
    expect(json).toContain('autoAlpha');
  });

  it('kill() hides the overlay so it can never stay stuck', async () => {
    stubMatchMedia({ reduced: false });
    const el = document.createElement('div');
    const h = overlayWipe(el, 'in');
    h.kill();
    expect(gsapStub.set).toHaveBeenCalledWith(el, expect.objectContaining({ autoAlpha: 0 }));
    expect(await settledWithin(h.finished)).toBe(true);
  });
});

describe('fadeCut', () => {
  it('fades out, cuts while hidden, fades back in (opacity only)', async () => {
    const cut = vi.fn();
    const h = fadeCut(main(), cut);
    const tl = last();
    expect(tl.endVars).toEqual([
      expect.objectContaining({ opacity: 0 }),
      expect.objectContaining({ opacity: 1 }),
    ]);
    expect(tl.endVars.some((v) => 'y' in v || 'x' in v || 'scale' in v)).toBe(false);
    expect(cut).not.toHaveBeenCalled();
    complete(tl);
    expect(cut).toHaveBeenCalledTimes(1);
    expect(await settledWithin(h.finished)).toBe(true);
  });

  it('kill still applies the cut exactly once and restores opacity', () => {
    const cut = vi.fn();
    const h = fadeCut(main(), cut);
    h.kill();
    h.kill();
    expect(cut).toHaveBeenCalledTimes(1);
    expect(gsapStub.set).toHaveBeenCalledWith(main(), { clearProps: 'opacity' });
  });

  it('no element: cuts immediately', () => {
    const cut = vi.fn();
    fadeCut(null, cut);
    expect(cut).toHaveBeenCalledTimes(1);
  });
});
