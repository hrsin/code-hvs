/** GitHub numbers from the official API and the public contribution calendar. */
import { getJson, getResponse, num, ProfileFetchError, type Fetch } from './fetch';
import type { Values } from './types';

interface Repo {
  stargazers_count?: unknown;
  fork?: unknown;
}

/** `token` (optional): its own 5,000 requests an hour instead of the 60 shared by Vercel's address. */
export async function fetchGithub(username: string, f: Fetch, token?: string): Promise<Values> {
  const api = token ? { headers: { Authorization: `Bearer ${token}` } } : undefined;
  const user = (await getJson(f, `https://api.github.com/users/${username}`, api)) as Record<
    string,
    unknown
  >;
  if (!user || typeof user !== 'object')
    throw new ProfileFetchError('GitHub sent an unexpected answer');
  const repos = await getJson(
    f,
    `https://api.github.com/users/${username}/repos?per_page=100&type=owner`, // first 100: enough here
    api,
  );
  const stars = Array.isArray(repos)
    ? (repos as Repo[])
        .filter((r) => r.fork !== true)
        .reduce((s, r) => s + (num(r.stargazers_count) ?? 0), 0)
    : null;
  const contributions = await pastYear(username, f);
  return { followers: num(user.followers), repos: num(user.public_repos), stars, contributions };
}

/** The calendar is a page, not an API: if it changes, only this number goes missing. */
async function pastYear(username: string, f: Fetch): Promise<number | null> {
  try {
    const html = await (
      await getResponse(f, `https://github.com/users/${username}/contributions`)
    ).text();
    const m = html.match(/([\d,]+)\s+contributions?\s+in the last year/);
    return m ? Number(m[1]!.replaceAll(',', '')) : null;
  } catch {
    return null;
  }
}
