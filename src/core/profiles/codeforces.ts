/**
 * Codeforces numbers through its official, keyless API (ADR-076). The rank title is text, so it is
 * not a metric; the numeric rating is.
 */
import { getJsonAnyStatus, num, ProfileFetchError, type Fetch } from './fetch';
import type { Values } from './types';

interface Answer<T> {
  status?: string;
  comment?: string;
  result?: T;
}

async function call<T>(f: Fetch, path: string, handle: string, extra = ''): Promise<T> {
  const url = `https://codeforces.com/api/${path}?handle${path === 'user.info' ? 's' : ''}=${encodeURIComponent(handle)}${extra}`;
  const a = (await getJsonAnyStatus(f, url)).body as Answer<T>;
  if (a?.status !== 'OK' || a.result === undefined)
    throw new ProfileFetchError(`Codeforces: ${a?.comment ?? 'no answer'}`.slice(0, 120));
  return a.result;
}

export async function fetchCodeforces(handle: string, f: Fetch): Promise<Values> {
  const [info] = await call<{ rating?: unknown; maxRating?: unknown }[]>(f, 'user.info', handle);
  const rated = await call<unknown[]>(f, 'user.rating', handle);
  const subs = await call<{ verdict?: string; problem?: { contestId?: number; index?: string } }[]>(
    f,
    'user.status',
    handle,
    '&from=1&count=10000',
  );
  const solved = new Set(
    subs.filter((s) => s.verdict === 'OK').map((s) => `${s.problem?.contestId}${s.problem?.index}`),
  );
  return {
    rating: num(info?.rating),
    maxRating: num(info?.maxRating),
    contests: Array.isArray(rated) ? rated.length : null,
    solved: solved.size,
  };
}
