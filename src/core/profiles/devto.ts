/** dev.to numbers through its official, keyless API (ADR-076). */
import { getResponse, num, ProfileFetchError, type Fetch } from './fetch';
import type { Values } from './types';

export async function fetchDevto(username: string, f: Fetch): Promise<Values> {
  const url = `https://dev.to/api/articles?username=${encodeURIComponent(username)}&per_page=1000`;
  let text: string;
  try {
    text = await (await getResponse(f, url)).text();
  } catch (e) {
    // getResponse words a 404 as "<host> answered 404"; say what it means here.
    if (e instanceof ProfileFetchError && e.message.endsWith('answered 404'))
      throw new ProfileFetchError('dev.to: user not found');
    throw e;
  }
  let list: unknown;
  try {
    list = JSON.parse(text);
  } catch {
    throw new ProfileFetchError('dev.to sent something other than JSON');
  }
  if (!Array.isArray(list)) throw new ProfileFetchError('dev.to sent something other than JSON');
  const sum = (key: string) =>
    list.reduce((n: number, a: Record<string, unknown>) => n + (num(a?.[key]) ?? 0), 0);
  return {
    articles: list.length,
    reactions: sum('public_reactions_count'),
    comments: sum('comments_count'),
  };
}
