/** Stack Overflow numbers through the official, keyless Stack Exchange API (ADR-076). */
import { getJsonAnyStatus, num, ProfileFetchError, type Fetch } from './fetch';
import type { Values } from './types';

/** Stack Exchange answers a bad id with 400 and an error_message; use it as the reason. */
async function read(f: Fetch, url: string): Promise<unknown> {
  const { ok, body } = await getJsonAnyStatus(f, url);
  const msg = (body as { error_message?: unknown } | null)?.error_message;
  if (!ok || typeof msg === 'string')
    throw new ProfileFetchError(
      `Stack Overflow: ${typeof msg === 'string' ? msg : 'refused'}`.slice(0, 120),
    );
  return body;
}

const BASE = 'https://api.stackexchange.com/2.3/users';

interface UserAnswer {
  items?: { reputation?: unknown; badge_counts?: Record<string, unknown> }[];
}

export async function fetchStackOverflow(id: string, f: Fetch): Promise<Values> {
  const u = `${BASE}/${encodeURIComponent(id)}`;
  const user = (await read(f, `${u}?site=stackoverflow`)) as UserAnswer;
  const item = user?.items?.[0];
  if (!item) throw new ProfileFetchError('Stack Overflow: user not found');
  const total = async (part: string) =>
    num(
      ((await read(f, `${u}/${part}?site=stackoverflow&filter=total`)) as { total?: unknown })
        ?.total,
    );
  const [answers, questions] = [await total('answers'), await total('questions')];
  const badges = item.badge_counts ?? {};
  return {
    reputation: num(item.reputation),
    answers,
    questions,
    gold: num(badges.gold),
    silver: num(badges.silver),
    bronze: num(badges.bronze),
  };
}
