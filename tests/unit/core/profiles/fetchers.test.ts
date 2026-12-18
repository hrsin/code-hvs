import { describe, expect, it, vi } from 'vitest';
import { fetchGithub } from '@core/profiles/github';
import { fetchLeetcode } from '@core/profiles/leetcode';
import { fetchStackOverflow } from '@core/profiles/stackoverflow';
import { fetchCodeforces } from '@core/profiles/codeforces';
import { fetchDevto } from '@core/profiles/devto';
import { ProfileFetchError } from '@core/profiles/fetch';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const html = (body: string, status = 200) => new Response(body, { status });

function githubFetch(over: Partial<Record<'user' | 'repos' | 'cal', Response>> = {}) {
  return vi.fn(async (url: string | URL | Request) => {
    const u = String(url);
    if (u.endsWith('/users/hrsin'))
      return over.user ?? json({ login: 'hrsin', followers: 5, public_repos: 18 });
    if (u.includes('/users/hrsin/repos'))
      return (
        over.repos ??
        json([
          { stargazers_count: 3, fork: false },
          { stargazers_count: 0, fork: false },
          { stargazers_count: 50, fork: true },
        ])
      );
    if (u.endsWith('/users/hrsin/contributions'))
      return over.cal ?? html('<h2>\n  123 contributions\n  in the last year\n</h2>');
    return html('nope', 404);
  }) as unknown as typeof fetch;
}

describe('fetchGithub', () => {
  it('reads followers, repos, stars on own repos and the past year of contributions', async () => {
    const f = githubFetch();
    expect(await fetchGithub('hrsin', f)).toEqual({
      followers: 5,
      repos: 18,
      stars: 3,
      contributions: 123,
    });
    expect(vi.mocked(f).mock.calls[0]![1]).toMatchObject({
      headers: { 'User-Agent': 'code-hvs-lab' },
    });
  });

  it('sends a token to the API when one is set, never to the calendar page', async () => {
    const f = githubFetch();
    await fetchGithub('hrsin', f, 'tok123');
    const calls = vi.mocked(f).mock.calls as unknown as [string, RequestInit][];
    for (const [url, init] of calls) {
      const auth = (init.headers as Record<string, string>).Authorization;
      expect(auth).toBe(url.startsWith('https://api.github.com/') ? 'Bearer tok123' : undefined);
    }
  });

  it('leaves contributions missing when the calendar has no total', async () => {
    const v = await fetchGithub('hrsin', githubFetch({ cal: html('<p>changed page</p>') }));
    expect(v.contributions).toBeNull();
  });

  it('fails with a readable reason when GitHub refuses', async () => {
    await expect(
      fetchGithub('hrsin', githubFetch({ user: json({ message: 'rate limit' }, 403) })),
    ).rejects.toThrow(ProfileFetchError);
  });
});

const LEETCODE_ANSWER = {
  data: {
    matchedUser: {
      profile: { ranking: 5000001 },
      submitStatsGlobal: {
        acSubmissionNum: [
          { difficulty: 'All', count: 14 },
          { difficulty: 'Easy', count: 9 },
          { difficulty: 'Medium', count: 5 },
          { difficulty: 'Hard', count: 0 },
        ],
      },
    },
    userContestRanking: null,
  },
};

describe('fetchLeetcode', () => {
  it('reads solved counts, ranking and contest rating (missing until a contest)', async () => {
    const f = vi.fn(async () => json(LEETCODE_ANSWER)) as unknown as typeof fetch;
    expect(await fetchLeetcode('hrsin', f)).toEqual({
      solved: 14,
      easy: 9,
      medium: 5,
      hard: 0,
      ranking: 5000001,
      contestRating: null,
    });
    const [url, init] = vi.mocked(f).mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://leetcode.com/graphql');
    expect(JSON.parse(init.body as string).variables).toEqual({ username: 'hrsin' });
  });

  it('rounds a contest rating', async () => {
    const answer = structuredClone(LEETCODE_ANSWER) as { data: Record<string, unknown> };
    answer.data.userContestRanking = { rating: 1523.6 };
    const f = vi.fn(async () => json(answer)) as unknown as typeof fetch;
    expect((await fetchLeetcode('hrsin', f)).contestRating).toBe(1524);
  });

  it.each([
    ['an unknown user', () => json({ data: { matchedUser: null, userContestRanking: null } })],
    ['an HTML page', () => html('<html>Just a moment...</html>')],
    ['a refusal', () => html('Forbidden', 403)],
  ])('fails with a readable reason for %s', async (_, answer) => {
    const f = vi.fn(async () => answer()) as unknown as typeof fetch;
    await expect(fetchLeetcode('hrsin', f)).rejects.toThrow(ProfileFetchError);
  });
});

const route = (routes: Record<string, () => Response>) =>
  vi.fn(async (url: string | URL | Request) => {
    const u = String(url);
    const hit = Object.keys(routes).find((k) => u.includes(k));
    return hit ? routes[hit]!() : html('nope', 404);
  }) as unknown as typeof fetch;

describe('fetchStackOverflow', () => {
  const ok = () =>
    route({
      '/answers': () => json({ total: 7 }),
      '/questions': () => json({ total: 2 }),
      '/users/123': () =>
        json({ items: [{ reputation: 1500, badge_counts: { gold: 1, silver: 2, bronze: 3 } }] }),
    });

  it('reads reputation, badges and the answer and question totals', async () => {
    expect(await fetchStackOverflow('123', ok())).toEqual({
      reputation: 1500,
      answers: 7,
      questions: 2,
      gold: 1,
      silver: 2,
      bronze: 3,
    });
  });

  it('says the user was not found when items is empty', async () => {
    const f = route({ '/users/123': () => json({ items: [] }) });
    await expect(fetchStackOverflow('123', f)).rejects.toThrow('Stack Overflow: user not found');
  });

  it('uses error_message when Stack Exchange answers 400', async () => {
    const f = route({ '/users/9': () => json({ error_message: 'ids: bad' }, 400) });
    await expect(fetchStackOverflow('9', f)).rejects.toThrow('Stack Overflow: ids: bad');
  });

  it('rejects an HTML body with a ProfileFetchError', async () => {
    const f = route({ '/users/123': () => html('<html>x</html>') });
    await expect(fetchStackOverflow('123', f)).rejects.toThrow(ProfileFetchError);
  });
});

describe('fetchCodeforces', () => {
  const sub = (contestId: number, index: string, verdict: string) => ({
    verdict,
    problem: { contestId, index },
  });
  const ok = (info: Record<string, unknown> = { rating: 1400, maxRating: 1500 }) =>
    route({
      'user.info': () => json({ status: 'OK', result: [info] }),
      'user.rating': () => json({ status: 'OK', result: [{}, {}, {}] }),
      'user.status': () =>
        json({
          status: 'OK',
          result: [
            sub(1, 'A', 'OK'),
            sub(1, 'A', 'OK'),
            sub(1, 'B', 'WRONG_ANSWER'),
            sub(2, 'C', 'OK'),
          ],
        }),
    });

  it('counts a problem solved twice once', async () => {
    expect(await fetchCodeforces('tourist', ok())).toEqual({
      rating: 1400,
      maxRating: 1500,
      contests: 3,
      solved: 2,
    });
  });

  it('leaves rating missing for an unrated user', async () => {
    const v = await fetchCodeforces('new', ok({}));
    expect(v.rating).toBeNull();
    expect(v.maxRating).toBeNull();
  });

  it('uses the API comment when the status is not OK', async () => {
    const f = route({
      'user.info': () => json({ status: 'FAILED', comment: 'handles: not found' }),
    });
    await expect(fetchCodeforces('zzz', f)).rejects.toThrow('Codeforces: handles: not found');
  });

  it('uses the comment when Codeforces answers 400', async () => {
    const f = route({
      'user.info': () => json({ status: 'FAILED', comment: 'handles: User not found' }, 400),
    });
    await expect(fetchCodeforces('zzz', f)).rejects.toThrow('Codeforces: handles: User not found');
  });

  it('rejects an HTML body with a ProfileFetchError', async () => {
    const f = route({ 'user.info': () => html('<html>x</html>') });
    await expect(fetchCodeforces('zzz', f)).rejects.toThrow(ProfileFetchError);
  });
});

describe('fetchDevto', () => {
  it('counts articles and sums reactions and comments', async () => {
    const f = route({
      '/api/articles': () =>
        json([
          { public_reactions_count: 4, comments_count: 1 },
          { public_reactions_count: 6, comments_count: 0 },
        ]),
    });
    expect(await fetchDevto('hrsin', f)).toEqual({ articles: 2, reactions: 10, comments: 1 });
  });

  it('leaves a total missing when any article lacks the count', async () => {
    const f = route({
      '/api/articles': () => json([{ public_reactions_count: 4 }, { comments_count: 2 }]),
    });
    expect(await fetchDevto('hrsin', f)).toEqual({ articles: 2, reactions: null, comments: null });
  });

  it('says the user was not found on a 404', async () => {
    await expect(fetchDevto('hrsin', route({}))).rejects.toThrow('dev.to: user not found');
  });

  it('rejects an HTML body with a ProfileFetchError', async () => {
    const f = route({ '/api/articles': () => html('<html>x</html>') });
    await expect(fetchDevto('hrsin', f)).rejects.toThrow(ProfileFetchError);
  });
});
