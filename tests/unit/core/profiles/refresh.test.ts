import { describe, expect, it, vi } from 'vitest';
import { refreshProfiles } from '@core/profiles/refresh';
import { createMemoryProfileStore } from '@core/profiles/store';
import { SEED_PROFILES } from '@core/profiles/forms';
import { ProfileFetchError } from '@core/profiles/fetch';

const T = Date.UTC(2026, 11, 18, 3);
const f = vi.fn() as unknown as typeof fetch;

const unused = vi.fn(async () => ({}));
const others = { stackoverflow: unused, codeforces: unused, devto: unused };

async function seeded() {
  const store = createMemoryProfileStore();
  await store.seedIfEmpty(SEED_PROFILES);
  const [gh, lc, li] = await store.list();
  return { store, gh: gh!.id, lc: lc!.id, li: li!.id };
}

describe('refreshProfiles', () => {
  it('stores what works and records why the rest failed, without throwing', async () => {
    const { store, gh, lc } = await seeded();
    const github = vi.fn(async () => ({ followers: 5, repos: 18, stars: 3, contributions: 9 }));
    const leetcode = vi.fn(async () => {
      throw new ProfileFetchError('leetcode.com answered 403');
    });
    expect(await refreshProfiles(store, T, { ...others, github, leetcode }, f)).toEqual({
      updated: 1,
      failed: 1,
    });
    expect(await store.snapshots(gh)).toEqual([
      { day: '2026-12-18', values: { followers: 5, repos: 18, stars: 3, contributions: 9 } },
    ]);
    expect((await store.get(lc))!.lastError).toBe('leetcode.com answered 403');
    expect(github).toHaveBeenCalledWith('hrsin', f);
  });

  it('hides unexpected errors behind a plain message', async () => {
    const { store, lc } = await seeded();
    const github = vi.fn(async () => ({}));
    const leetcode = vi.fn(async () => {
      throw new TypeError('secret internals');
    });
    await refreshProfiles(store, T, { ...others, github, leetcode }, f);
    expect((await store.get(lc))!.lastError).toBe('Update failed');
  });

  it('refreshes only the one asked for, and never fetches a by-hand profile', async () => {
    const { store, gh, li } = await seeded();
    const github = vi.fn(async () => ({}));
    const leetcode = vi.fn(async () => ({}));
    expect(await refreshProfiles(store, T, { ...others, github, leetcode }, f, gh)).toEqual({
      updated: 1,
      failed: 0,
    });
    expect(leetcode).not.toHaveBeenCalled();
    expect(await refreshProfiles(store, T, { ...others, github, leetcode }, f, li)).toEqual({
      updated: 0,
      failed: 0,
    });
  });

  it('stores only the numbers the kind has', async () => {
    const { store, gh } = await seeded();
    const github = vi.fn(async () => ({ followers: 5, injected: 1 }));
    await refreshProfiles(store, T, { ...others, github, leetcode: github }, f, gh);
    expect((await store.snapshots(gh))[0]!.values).toEqual({
      followers: 5,
      repos: null,
      stars: null,
      contributions: null,
    });
  });
});
