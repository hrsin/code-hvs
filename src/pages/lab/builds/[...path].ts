// GET /lab/builds/<name>/… (phase 09 T4, ADR-037): serves a static sub-project build from
// `lab-builds/<name>/` behind the lab gate. The middleware has already checked the session and
// its scope; @core/lab/builds decides which file the path means. On Vercel the files ship
// inside the function (`includeFiles` in astro.config.mjs), relative to its working directory.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { APIRoute } from 'astro';
import { BUILD_HEADERS, resolveBuildFile } from '@core/lab/builds';

export const prerender = false;

export const GET: APIRoute = async ({ url, redirect }) => {
  const target = resolveBuildFile(url.pathname);
  if (target.kind === 'redirect') return redirect(target.location, 308);
  if (target.kind === 'file') {
    try {
      const body = await readFile(join(process.cwd(), target.relPath));
      return new Response(body, {
        headers: { 'Content-Type': target.contentType, ...BUILD_HEADERS },
      });
    } catch {
      // Missing file: fall through to the same answer as an invalid path.
    }
  }
  return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
};
