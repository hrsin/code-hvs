/**
 * LeetCode numbers through its unofficial GraphQL endpoint (ADR-076). It can change or refuse
 * without warning; callers store the error and the owner can enter numbers by hand.
 */
import { getJson, num, ProfileFetchError, type Fetch } from './fetch';
import type { Values } from './types';

const URL_ = 'https://leetcode.com/graphql';
const QUERY = `query($username: String!) {
  matchedUser(username: $username) {
    profile { ranking }
    submitStatsGlobal { acSubmissionNum { difficulty count } }
  }
  userContestRanking(username: $username) { rating }
}`;

interface Answer {
  data?: {
    matchedUser?: {
      profile?: { ranking?: unknown };
      submitStatsGlobal?: { acSubmissionNum?: { difficulty?: unknown; count?: unknown }[] };
    } | null;
    userContestRanking?: { rating?: unknown } | null;
  };
}

export async function fetchLeetcode(username: string, f: Fetch): Promise<Values> {
  const answer = (await getJson(f, URL_, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Referer: `https://leetcode.com/u/${username}/` },
    body: JSON.stringify({ query: QUERY, variables: { username } }),
  })) as Answer;
  const user = answer?.data?.matchedUser;
  if (!user) throw new ProfileFetchError('LeetCode: user not found');
  const solved = new Map(
    (user.submitStatsGlobal?.acSubmissionNum ?? []).map((r) => [r.difficulty, num(r.count)]),
  );
  const rating = num(answer.data?.userContestRanking?.rating);
  return {
    solved: solved.get('All') ?? null,
    easy: solved.get('Easy') ?? null,
    medium: solved.get('Medium') ?? null,
    hard: solved.get('Hard') ?? null,
    ranking: num(user.profile?.ranking),
    contestRating: rating === null ? null : Math.round(rating),
  };
}
