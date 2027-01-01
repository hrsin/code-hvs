/** The film's clips on their way into the build: archives, their sums, and the sizes the page is told of (ADR-146). */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { folder, RUNGS, TAKE } from '@core/city/film/clips';
import { sizesIn } from '@core/city/film/device';
import { bringFilms, complete, type Films } from '../../../scripts/city-films';
import { filmFolders } from '../../../scripts/film/folders';
import { pack, unpack } from '../../../scripts/film/tar';

const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const clip = (name: string, text = name) => ({ name, data: Buffer.from(text) });
const MOODS = ['day', 'dusk', 'night'] as const;

let dir: string;
beforeEach(() => void (dir = mkdtempSync(join(tmpdir(), 'films-'))));
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('an archive', () => {
  it('gives back what was put in, whatever its length, and is always the same', () => {
    const files = [0, 1, 511, 512, 513].map((n, i) => ({
      name: `way-${i}.mp4`,
      data: Buffer.alloc(n, i + 1),
    }));
    expect(unpack(pack(files))).toEqual(files);
    expect(pack(files).equals(pack(files))).toBe(true);
  });

  it.each(['../x.mp4', '/etc/x.mp4', 'a/stand-0.mp4', 'stand-0.mp4.sh', 'stand.mp4', '..'])(
    'with a file named %s is refused',
    (name) => expect(() => unpack(pack([clip('stand-0.mp4'), clip(name)]))).toThrow('unexpected'),
  );

  it('takes no name that its place has no room for', () =>
    expect(() => pack([clip('x'.repeat(100))])).toThrow('too long'));
});

describe('bringing them', () => {
  const films = JSON.parse(readFileSync('scripts/city-films.json', 'utf8')) as Films;
  const good = pack([clip('stand-0.mp4'), clip('way-0.mp4')]);
  const evil = pack([clip('../x.mp4')]);
  let server: Server;
  let from: string;
  let asked: string[];
  beforeEach(async () => {
    asked = [];
    const files: Record<string, Buffer> = { good, evil };
    server = createServer((q, r) => {
      asked.push(q.url!);
      const file = files[/^\/v1\/(\w+)\.tar$/.exec(q.url!)?.[1] ?? ''];
      r.statusCode = file ? 200 : 404;
      r.end(file);
    });
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
    from = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterEach(() => void server.close());
  const bring = (sums: Record<string, string>) =>
    bringFilms(from, dir, { release: 'v1', take: 'take-9', sums });

  it('knows an archive for every size the page may ask for, and of the same recording', () => {
    const all = MOODS.flatMap((m) => RUNGS.map((r) => folder(m, r)));
    expect(Object.keys(films.sums).sort()).toEqual(all.sort());
    expect(films.take).toBe(TAKE);
  });

  it('unpacks one, keeps it while it is right, and replaces it when another is wanted', async () => {
    expect(await bring({ good: sha(good) })).toEqual([]);
    expect(readFileSync(join(dir, 'take-9/good/way-0.mp4'), 'utf8')).toBe('way-0.mp4');
    await bring({ good: sha(good) });
    expect(asked).toEqual(['/v1/good.tar']);
    writeFileSync(join(dir, 'take-9/good.sum'), 'of an older one');
    await bring({ good: sha(good) });
    rmSync(join(dir, 'take-9/good'), { recursive: true });
    await bring({ good: sha(good) });
    expect(asked).toHaveLength(3);
    expect(existsSync(join(dir, 'take-9/good/way-0.mp4'))).toBe(true);
  });

  it('tries one twice that is missing, wrong or dangerous, leaves it out and goes on', async () => {
    const failed = await bring({
      ...{ gone: sha(good), evil: sha(evil), good: sha(good) },
    });
    expect(failed.sort()).toEqual([
      expect.stringMatching(/evil\.tar unexpected file/),
      expect.stringMatching(/gone\.tar answered 404/),
    ]);
    expect(asked.filter((u) => u.includes('gone'))).toHaveLength(2);
    expect(await bring({ evil: sha(good) })).toEqual([expect.stringMatching(/not the archive/)]);
    expect(['good', 'gone', 'evil'].map((s) => existsSync(join(dir, 'take-9', s)))).toEqual([
      ...[true, false, false],
    ]);
    expect(existsSync(join(dir, 'x.mp4')) || existsSync(join(dir, 'take-9/x.mp4'))).toBe(false);
  });

  it('is enough with one size for every time of day and shape', () => {
    const one = MOODS.flatMap((m) => [`${m}-wide-720-avc`, `${m}-tall-1080-hevc`]);
    expect(complete(one)).toBe(true);
    for (const less of one) expect(complete(one.filter((s) => s !== less)), less).toBe(false);
  });
});

describe('the sizes the page is told of', () => {
  const put = (size: string, clips: Record<string, string>) => {
    mkdirSync(join(dir, TAKE, size), { recursive: true });
    for (const [n, text] of Object.entries(clips)) writeFileSync(join(dir, TAKE, size, n), text);
  };
  const whole = { 'stand-0.mp4': 'x', 'way-0.mp4': 'x' };

  it('are those with all their clips, each as long as it should be', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    put('day-wide-720-avc', whole);
    put('dusk-wide-720-avc', { 'stand-0.mp4': 'x' });
    put('night-wide-720-avc', { ...whole, 'way-0.mp4': '' });
    expect(filmFolders(dir)).toEqual([`${TAKE}/day-wide-720-avc`]);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
    expect(filmFolders(join(dir, 'none'))).toEqual([]);
  });

  it('are offered only where they are there by day, at dusk and at night', () => {
    for (const m of MOODS) put(`${m}-wide-720-avc`, whole);
    put('dusk-tall-720-avc', whole);
    expect(sizesIn(filmFolders(dir)).map((r) => `${r.cut} ${r.id}`)).toEqual(['wide 720-avc']);
    expect(sizesIn(['take-0/day-wide-720-avc'])).toEqual([]);
  });
});
