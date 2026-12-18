/** Stack Overflow numbers through the official, keyless Stack Exchange API (ADR-076). */
import { getJson, num, ProfileFetchError, type Fetch } from './fetch';
import type { Values } from './types';

const BASE = 'https://api.stackexchange.com/2.3/users';

interface UserAnswer {
  items?: { reputation?: unknown; badge_counts?: Record<string, unknown> }[];
}

export async function fetchStackOverflow(id: string, f: Fetch): Promise<Values> {
  const u = `${BASE}/${encodeURIComponent(id)}`;
  const user = (await getJson(f, `${u}?site=stackoverflow`)) as UserAnswer;
  const item = user?.items?.[0];
  if (!item) throw new ProfileFetchError('Stack Overflow: user not found');
  const total = async (part: string) =>
    num(
      ((await getJson(f, `${u}/${part}?site=stackoverflow&filter=total`)) as { total?: unknown })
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
