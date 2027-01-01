/**
 * Fetches what the 3D city will ask for, and works out the way of its camera, off the page's thread (ahead.ts, ADR-147).
 * What it fetches it throws away: the browser's cache keeps it. Of three.js it holds only the sums that a path needs.
 */
import { loadPath } from '../halcyon/camera/path';
import { Timeline } from '../halcyon/camera/timeline';
import type { Point } from '../halcyon/city/clearance';
import { sample } from '../halcyon/city/route';
import { files } from '../halcyon/engine/files';

/** One thing to do. `code`: a module, with all that it imports. `route`: where the paths are served from. */
export type Errand = { get: string } | { code: string } | { route: string };
export type Answer = { ok: boolean; route?: Point[] };

const low = async (url: string): Promise<Response> => {
  const r = await fetch(url, { priority: 'low' });
  if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`);
  return r;
};

/** What a built module imports before it can run. Those it asks for later are not among them. */
const importsOf = (code: string): string[] =>
  [...code.matchAll(/\b(?:from|import)\s*["'`](\.{1,2}\/[^"'`]+\.js)["'`]/g)].map((m) => m[1]!);

async function code(url: string, had = new Set<string>()): Promise<void> {
  if (had.has(url)) return;
  had.add(url);
  const text = await (await low(url)).text();
  for (const next of importsOf(text)) await code(new URL(next, url).href, had);
}

/** The same points, to the last digit, as world-create.ts works out from the same files. */
async function routeFrom(base: string): Promise<Point[]> {
  files.base = base;
  const [line, arrival] = await Promise.all([Timeline.load(), loadPath('arrival')]);
  return sample([arrival, ...line.flights]).map(({ x, y, z }) => ({ x, y, z }));
}

async function run(e: Errand): Promise<Answer> {
  if ('route' in e) return { ok: true, route: await routeFrom(e.route) };
  if ('code' in e) await code(e.code);
  else await (await low(e.get)).body!.pipeTo(new WritableStream());
  return { ok: true };
}

addEventListener('message', (e: MessageEvent<Errand>) => {
  run(e.data).then(
    (a) => self.postMessage(a),
    () => self.postMessage({ ok: false } satisfies Answer),
  );
});
