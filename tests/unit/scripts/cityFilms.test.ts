// @vitest-environment node
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { filmSources } from '@core/city/film/choose';
import { bringFilms, FILMS, WIDE_FILMS } from '../../../scripts/city-films';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
let dir: string;
let server: Server;
let from: string;
let asked: string[];
beforeEach(async () => {
  asked = [];
  dir = mkdtempSync(join(tmpdir(), 'films-'));
  server = createServer((q, r) => {
    asked.push(q.url!);
    r.statusCode = q.url === '/gone.mp4' ? 404 : 200;
    r.end('film');
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  from = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterEach(() => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('city-films', () => {
  it('knows every file the page asks for', () => {
    const names = (['day', 'dusk', 'night'] as const).flatMap((m) =>
      filmSources(m).map((s) => s.src.replace('/city-video/', '')),
    );
    expect(Object.keys(FILMS).sort()).toEqual(names.sort());
  });

  it('knows the wide films weaker computers ask for', () => {
    const names = (['day', 'dusk', 'night'] as const).flatMap((m) =>
      filmSources(m, 'wide').map((s) => s.src.replace('/city-video/', '')),
    );
    expect(Object.keys(WIDE_FILMS).sort()).toEqual(names.sort());
  });

  it('brings a film, and keeps one that is right already', async () => {
    writeFileSync(join(dir, 'old.mp4'), 'cut off');
    const films = { 'new.mp4': sha('film'), 'old.mp4': sha('film') };
    await bringFilms(from, dir, films);
    expect(readFileSync(join(dir, 'old.mp4'), 'utf8')).toBe('film');
    await bringFilms(from, dir, films);
    expect(asked).toHaveLength(2);
  });

  it('fails over a file that is missing or not the one expected, and writes nothing', async () => {
    await expect(bringFilms(from, dir, { 'gone.mp4': sha('film') })).rejects.toThrow('404');
    await expect(bringFilms(from, dir, { 'bad.mp4': sha('x') })).rejects.toThrow('expected');
    expect(existsSync(join(dir, 'bad.mp4'))).toBe(false);
  });
});
