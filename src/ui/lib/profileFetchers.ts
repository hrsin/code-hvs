/** The profile readers for this deployment (ADR-076), with the optional GitHub token. Server only. */
import { fetchGithub } from '@core/profiles/github';
import { fetchLeetcode } from '@core/profiles/leetcode';
import { fetchStackOverflow } from '@core/profiles/stackoverflow';
import { fetchCodeforces } from '@core/profiles/codeforces';
import { fetchDevto } from '@core/profiles/devto';
import type { Fetcher } from '@core/profiles/refresh';
import type { AutoKind } from '@core/profiles/types';
import { privateSettings } from './private';

export function profileFetchers(): Record<AutoKind, Fetcher> {
  const token = privateSettings().profiles.githubToken?.trim();
  return {
    github: (u, f) => fetchGithub(u, f, token),
    leetcode: fetchLeetcode,
    stackoverflow: fetchStackOverflow,
    codeforces: fetchCodeforces,
    devto: fetchDevto,
  };
}
