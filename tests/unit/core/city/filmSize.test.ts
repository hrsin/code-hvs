/** Which size of the film a device plays (ADR-146), and how that changes as device and line show what they can. */
import { describe, expect, it, vi } from 'vitest';
import { Choice } from '@core/city/film/choice';
import { type FilmCut, RUNGS } from '@core/city/film/clips';
import {
  cutFor,
  lightest,
  type Link,
  needed,
  type Playable,
  sizeFor,
  struggles,
  type View,
} from '@core/city/film/size';

const all: Playable[] = RUNGS.map((rung) => ({ rung, smooth: true, efficient: true }));
/** A device that plays only these as they should be. */
const only = (test: (p: Playable) => boolean, lacks: Partial<Playable>): Playable[] =>
  all.map((p) => (test(p) ? p : { ...p, ...lacks }));
const oldOne = only((p) => p.rung.codec === 'avc', { smooth: false });
const byProcessor = only(() => false, { efficient: false });

const HD: View = { w: 1920, h: 1080, dpr: 1 };
const LAPTOP: View = { w: 1440, h: 900, dpr: 2 };
const UHD: View = { w: 1920, h: 1080, dpr: 2 };
const PHONE: View = { w: 412, h: 915, dpr: 2.625 };

describe('the right size', () => {
  it.each<[string, string | null, FilmCut, View, Link?, Playable[]?, number?]>([
    ['a full HD screen', '1080-hevc', 'wide', HD],
    ['a small laptop', '720-avc', 'wide', { w: 1366, h: 768, dpr: 1 }],
    ['a 1440p screen', '1440-hevc', 'wide', { w: 2560, h: 1440, dpr: 1 }],
    ['a fine laptop', '2160-hevc', 'wide', LAPTOP],
    ['a phone', '1440-hevc', 'tall', PHONE],
    ['a screen finer than any film', '2160-hevc', 'wide', { ...UHD, dpr: 4 }],
    ['one that plays no HEVC', '1080-avc', 'wide', UHD, {}, oldOne],
    ['one whose processor decodes', '1080-hevc', 'wide', UHD, {}, byProcessor],
    ['after 4K stuttered', '1440-hevc', 'wide', UHD, {}, all, 3840 * 2160],
    ['after 1440 did too: not more bits for the same picture', '1080-hevc', 'wide', UHD, {}, all, 2560 * 1440], // prettier-ignore
    ['a line that Chrome says is fast', '2160-hevc', 'wide', UHD, { downlink: 10 }],
    ['a middling line', '1080-hevc', 'wide', UHD, { downlink: 8 }],
    ['a slow line', '1080-hevc', 'wide', UHD, { downlink: 5 }],
    ['a line too slow for any', '720-avc', 'wide', UHD, { downlink: 1 }],
    ['3g, whatever it says of its speed', '720-avc', 'tall', PHONE, { effectiveType: '3g', downlink: 9 }], // prettier-ignore
    ['2g: the still pictures', null, 'tall', PHONE, { effectiveType: '2g' }],
    ['slow-2g', null, 'tall', PHONE, { effectiveType: 'slow-2g' }],
    ['who saves data', null, 'wide', HD, { saveData: true, downlink: 10 }],
    ['one that plays nothing', null, 'wide', HD, {}, []],
  ])('for %s is %s', (_, id, cut, view, link = {}, can = all, under = Infinity) => {
    const r = sizeFor(can, cut, view, link, under);
    expect(r?.id ?? null).toBe(id);
    if (r) expect(r.cut).toBe(cut);
    // where there is one, there is a light one to begin with
    expect(lightest(can, cut, link)?.id ?? null).toBe(id && '720-avc');
  });

  it('is measured by what covers the window', () => {
    expect(needed('wide', HD)).toBeCloseTo(1080);
    expect(needed('wide', { w: 1440, h: 900, dpr: 1 })).toBeCloseTo(900); // its sides are cut off
    expect(needed('wide', { w: 2560, h: 1080, dpr: 1 })).toBeCloseTo(1440); // its top and foot
    expect(needed('tall', { w: 412, h: 915, dpr: 2 })).toBeCloseTo(915 * (9 / 16) * 2);
  });

  it.each([
    [412, 915, 'tall'],
    [799, 1000, 'tall'],
    [800, 1000, 'wide'],
    [1920, 1080, 'wide'],
  ])('a window of %d by %d gets the %s film', (w, h, cut) => expect(cutFor(w, h)).toBe(cut));

  it.each([
    [10, 20, false], // too few to say
    [5, 100, false],
    [20, 100, true],
  ])('%d pictures dropped of %d: a smaller one? %s', (dropped, total, want) =>
    expect(struggles(dropped, total)).toBe(want),
  );
});

describe('the choice', () => {
  const choice = (link: Link = {}) => {
    const changed = vi.fn();
    const c = new Choice('wide', all, link, () => UHD, changed);
    changed.mockClear();
    return { c, changed, now: () => `${c.light?.id} ${c.right?.id}` };
  };

  it('goes by what the line has shown, not by what the browser said', () => {
    const { c, changed, now } = choice({ downlink: 1.5 });
    expect(now()).toBe('720-avc 720-avc');
    c.heard(40);
    expect(now()).toBe('720-avc 2160-hevc');
    c.heard(40);
    expect(changed).toHaveBeenCalledOnce(); // nothing new
    c.heard(2); // one slow clip among fast ones
    expect(now()).toBe('720-avc 2160-hevc');
    c.heard(3, true); // the picture stood still
    expect(now()).toBe('720-avc 720-avc');
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it('goes below a size that stutters and never up to it again, until there is none left', () => {
    const { c, now } = choice();
    for (const id of ['1440-hevc', '1080-hevc', '720-avc']) {
      expect(c.below(c.right!)).toBe(true);
      c.heard(100);
      expect(now()).toBe(`720-avc ${id}`);
    }
    expect(c.below(c.right!)).toBe(false);
  });

  it('keeps to who saves data, however fast the line, and follows the shape of the window', () => {
    const saving = choice({ saveData: true });
    saving.c.heard(100);
    expect(saving.c.right).toBeNull();
    const { c, changed } = choice();
    c.pick('tall');
    expect([c.light!.cut, c.right!.cut]).toEqual(['tall', 'tall']);
    expect(changed).toHaveBeenCalledOnce();
  });
});
