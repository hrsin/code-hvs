// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { moodsIn } from '../../../scripts/film/browser';
import { Hevc } from '../../../scripts/film/hevc';
import { indexFirst, Mp4, Recording } from '../../../scripts/film/mp4';

let dir: string;
beforeEach(() => (dir = mkdtempSync(join(tmpdir(), 'film-'))));
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const HEADER = Buffer.from([1, 0x64, 0, 52, 0xff]);
/** 65 frames, each full of its own number, a key frame every 30. */
const FRAMES = Array.from({ length: 65 }, (_, i) => Buffer.alloc(i + 1, i));
function film(): string {
  const path = join(dir, 'a.mp4');
  const f = new Mp4(path, { w: 1080, h: 1920, fps: 60 });
  FRAMES.forEach((b, i) => f.add(b, i % 30 === 0));
  f.end('avc', HEADER);
  return path;
}
/** Where the index says each group of 30 frames starts. */
function offsets(b: Buffer): number[] {
  const at = b.indexOf('co64') + 8;
  return Array.from({ length: b.readUInt32BE(at) }, (_, k) =>
    Number(b.readBigUInt64BE(at + 4 + k * 8)),
  );
}

describe('the MP4 of a film', () => {
  it('gives back the frames, key frames and header it was given', () => {
    const r = new Recording(film());
    expect(r.sizes).toEqual(FRAMES.map((b) => b.length));
    expect(r.keys).toEqual([0, 30, 60]);
    expect(r.description).toEqual(HEADER);
    expect(r.frames(31, 33)).toEqual(Buffer.concat(FRAMES.slice(31, 33)));
    r.close();
  });

  it('points at the right frames, also with the index moved to the start', () => {
    const last = readFileSync(film());
    const first = indexFirst(last);
    expect(first.length).toBe(last.length);
    expect(first.indexOf('moov')).toBeLessThan(first.indexOf('mdat'));
    for (const b of [last, first]) {
      const at = offsets(b);
      expect(at).toHaveLength(3);
      at.forEach((o, k) => expect(b.subarray(o, o + 30 * k + 1)).toEqual(FRAMES[30 * k]));
    }
  });

  it('refuses a film that was cut off', () => {
    expect(() => indexFirst(readFileSync(film()).subarray(0, 500))).toThrow('not finished');
  });
});

describe('HEVC for an MP4', () => {
  const start = Buffer.from([0, 0, 0, 1]);
  const vps = Buffer.from([0x40, 1, 0x0c, 1, 0xff, 0xff, 0x21, 0x60]);
  const sps = Buffer.from([0x42, 1, 1, 0x21, 0x60, 0, 0, 3, 0, 0x90, 0, 0, 3, 0, 0, 3, 0, 0x7b, 9]);
  const pps = Buffer.from([0x44, 1, 0xc0]);
  const picture = Buffer.from([0x26, 1, 5, 6, 7]);
  const key = Buffer.concat([vps, sps, pps, picture].flatMap((n) => [start, n]));

  it('puts lengths for start codes, and the parameter sets in the header, as Main tier', () => {
    const h = new Hevc();
    expect(h.frame(key)).toEqual(Buffer.concat([Buffer.from([0, 0, 0, 5]), picture]));
    const d = h.description();
    // version, Main profile in Main tier, then twelve bytes in with the padding bytes gone: the level
    expect([d[0], d[1], d[12]]).toEqual([1, 0x01, 0x7b]);
    expect(d.includes(pps)).toBe(true);
    expect(d.includes(sps)).toBe(false); // it said High tier
  });

  it('stops if the parameter sets change halfway', () => {
    const h = new Hevc();
    h.frame(key);
    const other = Buffer.concat([start, Buffer.from([0x44, 1, 0xc1]), start, picture]);
    expect(() => h.frame(other)).toThrow('change');
  });
});

describe('the times of day asked for', () => {
  it('are all three, or those named', () => {
    expect(moodsIn(undefined)).toEqual(['day', 'dusk', 'night']);
    expect(moodsIn('night,day')).toEqual(['night', 'day']);
    expect(() => moodsIn('noon')).toThrow('noon');
  });
});
