import { describe, expect, it } from 'vitest';
import { buildHref, contentTypeFor, resolveBuildFile } from '@core/lab/builds';

describe('resolveBuildFile', () => {
  it('maps paths inside a build to files under lab-builds/<name>/', () => {
    expect(resolveBuildFile('/lab/builds/hello/')).toEqual({
      kind: 'file',
      relPath: 'lab-builds/hello/index.html',
      contentType: 'text/html; charset=utf-8',
    });
    expect(resolveBuildFile('/lab/builds/hello/assets/app.js')).toMatchObject({
      relPath: 'lab-builds/hello/assets/app.js',
      contentType: 'text/javascript; charset=utf-8',
    });
    expect(resolveBuildFile('/lab/builds/hello/docs/')).toMatchObject({
      relPath: 'lab-builds/hello/docs/index.html',
    });
  });

  it('redirects the bare build path to its trailing-slash form', () => {
    expect(resolveBuildFile('/lab/builds/hello')).toEqual({
      kind: 'redirect',
      location: '/lab/builds/hello/',
    });
    expect(buildHref('hello')).toBe('/lab/builds/hello/');
  });

  it.each([
    '/lab/builds',
    '/lab/builds/',
    '/lab/builds/../secrets',
    '/lab/builds/hello/../../package.json',
    '/lab/builds/hello/./index.html',
    '/lab/builds/hello//index.html',
    '/lab/builds/hello/.env',
    '/lab/builds/hello/%2e%2e/x.html',
    '/lab/builds/Hello/index.html',
    '/lab/builds/-x/index.html',
    String.raw`/lab/builds/hello/..\x.html`,
    '/lab/builds/hello/server.ts',
    '/lab/builds/hello/noext',
    '/lab/ui',
    `/lab/builds/hello/${'a/'.repeat(20)}x.html`,
  ])('refuses %s', (path) => expect(resolveBuildFile(path).kind).not.toBe('file'));

  it('serves only known, harmless content types', () => {
    expect(contentTypeFor('a.CSS')).toBe('text/css; charset=utf-8');
    expect(contentTypeFor('a.wasm')).toBe('application/wasm');
    for (const f of ['a.ts', 'a.map', 'a.env', 'a', 'a.html.bak']) {
      expect(contentTypeFor(f), f).toBeNull();
    }
  });
});
