/**
 * Serve the production build locally, the way Vercel will (ADR-031). `astro preview` refuses to
 * run with the Vercel adapter once a route is on demand (`/api/contact`), so this reads the Build
 * Output API directly: `.vercel/output/config.json` routes, `static/` files, and the bundled
 * function (a `fetch(request)` handler) for everything routed to it.
 *
 * Usage: `npm run preview -- --port 4322` (after `npm run build`). Env vars reach the function
 * through `process.env` (e.g. `CONTACT_PROVIDER=console` for the e2e run).
 * Local only: an incoming `x-forwarded-for` is passed through so tests can stand in for distinct
 * clients (rate limiting); on Vercel the platform sets that header itself.
 */
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const OUT = join(process.cwd(), '.vercel/output');
const STATIC = join(OUT, 'static');

interface Route {
  src?: string;
  dest?: string;
  status?: number;
  headers?: Record<string, string>;
  continue?: boolean;
  handle?: string;
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.glb': 'model/gltf-binary',
  '.ktx2': 'image/ktx2',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
};

/** The file a path maps to (`/x` → `x`, `x.html`, `x/index.html`), never outside `static/`. */
export function staticFile(root: string, pathname: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const base = normalize(join(root, decoded));
  if (base !== root && !base.startsWith(root + sep)) return null;
  for (const candidate of [base, `${base}.html`, join(base, 'index.html')]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

type Handler = { fetch(request: Request): Promise<Response> };
const functions = new Map<string, Promise<Handler>>();
function loadFunction(dest: string): Promise<Handler> {
  let fn = functions.get(dest);
  if (!fn) {
    const dir = join(OUT, 'functions', `${dest.replace(/^\//, '')}.func`);
    const { handler } = JSON.parse(readFileSync(join(dir, '.vc-config.json'), 'utf8')) as {
      handler: string;
    };
    fn = import(pathToFileURL(join(dir, handler)).href).then((m) => m.default as Handler);
    functions.set(dest, fn);
  }
  return fn;
}

/** Text goes out compressed, as on Vercel: Lighthouse measures what a visitor downloads. Null: as it is. */
export function compressed(
  body: Buffer,
  type: string,
  accept: string | undefined,
): { encoding: 'br' | 'gzip'; body: Buffer } | null {
  if (!accept || body.length < 1024) return null;
  if (!/^text\/|javascript|json|xml|svg|wasm|gltf/.test(type)) return null;
  if (/\bbr\b/.test(accept)) {
    const params = { [constants.BROTLI_PARAM_QUALITY]: 5 }; // a CDN compresses as it goes, not at the best level
    return { encoding: 'br', body: brotliCompressSync(body, { params }) };
  }
  return /\bgzip\b/.test(accept) ? { encoding: 'gzip', body: gzipSync(body) } : null;
}

/** The part of a file a `Range` header asks for: Safari plays no video from a server that ignores it. Null: all of it. */
export function rangeOf(header: string | undefined, size: number): [number, number] | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header ?? '');
  if (!m || (!m[1] && !m[2])) return null;
  const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const to = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
  return from <= to ? [from, to] : null;
}

function sendVideo(
  req: IncomingMessage,
  res: ServerResponse,
  file: string,
  headers: Record<string, string>,
) {
  const size = statSync(file).size;
  const part = rangeOf(req.headers.range, size);
  const [start, end] = part ?? [0, size - 1];
  res.writeHead(part ? 206 : 200, {
    'Content-Type': 'video/mp4',
    'Accept-Ranges': 'bytes',
    'Content-Length': end - start + 1,
    ...(part ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {}),
    ...headers,
  });
  if (req.method === 'HEAD') return res.end();
  const stream = createReadStream(file, { start, end });
  res.on('close', () => stream.destroy()); // a player drops a request each time it seeks
  return stream.pipe(res);
}

/** Each file once: a build does not change while it is served. */
const packed = new Map<string, ReturnType<typeof compressed>>();

function sendFile(
  req: IncomingMessage,
  res: ServerResponse,
  file: string,
  status: number,
  headers: Record<string, string>,
) {
  if (extname(file) === '.mp4') return sendVideo(req, res, file, headers);
  const type = TYPES[extname(file)] ?? 'application/octet-stream';
  const accept = req.headers['accept-encoding'] as string | undefined;
  const key = `${accept} ${file} ${statSync(file).mtimeMs}`;
  if (!packed.has(key)) packed.set(key, compressed(readFileSync(file), type, accept));
  const small = packed.get(key);
  res.writeHead(status, {
    'Content-Type': type,
    ...(small ? { 'Content-Encoding': small.encoding, Vary: 'Accept-Encoding' } : {}),
    ...headers,
  });
  res.end(small?.body ?? readFileSync(file));
}

async function callFunction(
  dest: string,
  req: IncomingMessage,
  res: ServerResponse,
  headers: Record<string, string>,
) {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  const h = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (typeof v === 'string') h.set(k, v);
    else if (Array.isArray(v)) h.set(k, v.join(', '));
  }
  if (!h.has('x-forwarded-for')) h.set('x-forwarded-for', req.socket.remoteAddress ?? '127.0.0.1');
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const request = new Request(url, {
    method: req.method,
    headers: h,
    ...(hasBody ? { body: Readable.toWeb(req) as ReadableStream, duplex: 'half' } : {}),
  } as RequestInit);
  const response = await (await loadFunction(dest)).fetch(request);
  const out: Record<string, string | string[]> = { ...headers };
  response.headers.forEach((v, k) => (out[k] = v));
  // Several cookies stay several headers (forEach would keep only the last one here).
  const cookies = response.headers.getSetCookie();
  if (cookies.length) out['set-cookie'] = cookies;
  res.writeHead(response.status, out);
  if (response.body) Readable.fromWeb(response.body as never).pipe(res);
  else res.end();
}

async function handle(req: IncomingMessage, res: ServerResponse, routes: Route[]) {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost');
  const headers: Record<string, string> = {};
  for (const route of routes) {
    if (route.handle === 'filesystem') {
      const file = staticFile(STATIC, pathname);
      if (file && (req.method === 'GET' || req.method === 'HEAD'))
        return sendFile(req, res, file, 200, headers);
      continue;
    }
    if (!route.src || !new RegExp(route.src).test(pathname)) continue;
    // Lower-case names, so a function header of the same name replaces a route one (no dupes).
    for (const [k, v] of Object.entries(route.headers ?? {})) headers[k.toLowerCase()] = v;
    if (route.continue) continue;
    if (headers.location && route.status && route.status >= 300 && route.status < 400)
      return res.writeHead(route.status, headers).end();
    const dest = route.dest ?? pathname;
    if (dest.startsWith('/')) {
      const file = staticFile(STATIC, dest);
      if (file) return sendFile(req, res, file, route.status ?? 200, headers);
    } else {
      return callFunction(dest, req, res, headers);
    }
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
}

function main(argv: string[]) {
  const i = argv.indexOf('--port');
  const port = Number(i >= 0 ? argv[i + 1] : process.env.PORT) || 4321;
  const config = JSON.parse(readFileSync(join(OUT, 'config.json'), 'utf8')) as { routes: Route[] };
  createServer((req, res) => {
    handle(req, res, config.routes).catch((err: unknown) => {
      console.error('[serve-build]', err);
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Internal error');
    });
  }).listen(port, () => console.log(`Serving .vercel/output at http://localhost:${port}`));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2));
}
