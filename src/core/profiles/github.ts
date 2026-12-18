/** GitHub numbers from the official API and the public contribution calendar (no token). */
import { getJson, getResponse, num, ProfileFetchError, type Fetch } from './fetch';
import type { Values } from './types';

interface Repo {
  stargazers_count?: unknown;
  fork?: unknown;
}

export async function fetchGithub(username: string, f: Fetch): Promise<Values> {
  const user = (await getJson(f, `https://api.github.com/users/${username}`)) as Record<
    string,
    unknown
  >;
  if (!user || typeof user !== 'object')
    throw new ProfileFetchError('GitHub sent an unexpected answer');
  const repos = await getJson(
    f,
    `https://api.github.com/users/${username}/repos?per_page=100&type=owner`,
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
