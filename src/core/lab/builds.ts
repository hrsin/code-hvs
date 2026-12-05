/**
 * Static lab sub-project builds (Brief §12, ADR-037), framework-free. A build lives in
 * `lab-builds/<name>/` at the repo root (never `public/`, which the CDN serves before the gate
 * runs, ADR-035) and is served by the gated route `/lab/builds/<name>/…`. This module only
 * decides which file a request means and which headers it gets; the route reads the file.
 */
import { LAB_ROOT } from './auth';

export const BUILDS_DIR = 'lab-builds';
export const BUILDS_PATH = `${LAB_ROOT}/builds`;

/** A build's URL; the trailing slash makes the build's relative asset URLs resolve inside it. */
export const buildHref = (name: string): string => `${BUILDS_PATH}/${name}/`;

const NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;
const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

export type BuildFile =
  | { kind: 'file'; relPath: string; contentType: string }
  | { kind: 'redirect'; location: string }
  | { kind: 'none' };

const TYPES: Readonly<Record<string, string>> = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  woff2: 'font/woff2',
  wasm: 'application/wasm',
  glb: 'model/gltf-binary',
  txt: 'text/plain; charset=utf-8',
};

export function contentTypeFor(file: string): string | null {
  const ext = /\.([a-z0-9]+)$/i.exec(file)?.[1]?.toLowerCase();
  return (ext && TYPES[ext]) ?? null;
}

/**
 * The file a request path under `/lab/builds/` refers to, as a path relative to the repo root,
 * or nothing. Every segment must be a plain name (no dot segments, hidden files or encoded
 * characters), so the result can never leave `lab-builds/<name>/`. A directory path means its
 * `index.html`; the bare build path redirects to its trailing-slash form.
 */
export function resolveBuildFile(pathname: string): BuildFile {
  if (!pathname.startsWith(`${BUILDS_PATH}/`)) return { kind: 'none' };
  const [name = '', ...segments] = pathname.slice(BUILDS_PATH.length + 1).split('/');
  if (!NAME.test(name)) return { kind: 'none' };
  if (segments.length === 0) return { kind: 'redirect', location: buildHref(name) };
  if (segments.at(-1) === '') segments[segments.length - 1] = 'index.html';
  if (segments.length > 16 || !segments.every((s) => SEGMENT.test(s))) return { kind: 'none' };
  const file = segments.join('/');
  const contentType = contentTypeFor(file);
  if (!contentType) return { kind: 'none' };
  return { kind: 'file', relPath: `${BUILDS_DIR}/${name}/${file}`, contentType };
}

/**
 * Headers for a build file on top of the lab headers: framed only by this site, never
 * content-sniffed into another type.
 */
export const BUILD_HEADERS: Readonly<Record<string, string>> = {
  'Content-Security-Policy': "frame-ancestors 'self'",
  'X-Content-Type-Options': 'nosniff',
};
