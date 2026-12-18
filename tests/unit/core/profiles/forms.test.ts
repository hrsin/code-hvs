import { describe, expect, it } from 'vitest';
import { parseProfileForm, parseValuesForm, SEED_PROFILES } from '@core/profiles/forms';
import { KIND_METRICS } from '@core/profiles/types';

const github = {
  name: 'GitHub',
  link: 'https://github.com/hrsin',
  kind: 'github',
  username: 'hrsin',
};

describe('parseProfileForm', () => {
  it("gives an automatic profile its kind's numbers", () => {
    expect(parseProfileForm(github)).toEqual({
      name: 'GitHub',
      link: 'https://github.com/hrsin',
      kind: 'github',
      username: 'hrsin',
      metrics: ['followers', 'repos', 'stars', 'contributions'],
    });
    expect(parseProfileForm({ ...github, kind: 'leetcode' })!.metrics).toEqual(
      KIND_METRICS.leetcode,
    );
  });

  it("keeps a by-hand profile's own number names, trimmed", () => {
    const p = parseProfileForm({
      name: ' LinkedIn ',
      link: 'https://www.linkedin.com/in/harshvsingh2027',
      kind: 'manual',
      metrics: ' followers , profile views ,,',
    });
    expect(p).toMatchObject({
      name: 'LinkedIn',
      kind: 'manual',
      username: null,
      metrics: ['followers', 'profile views'],
    });
  });

  it.each([
    ['a username that leaves its path', { ...github, username: '../x' }],
    ['a username with a query', { ...github, username: 'a?b' }],
    ['a 40-character username', { ...github, username: 'a'.repeat(40) }],
    ['no username for an automatic kind', { ...github, username: '' }],
    ['a script link', { ...github, link: 'javascript:alert(1)' }],
    ['a plain http link', { ...github, link: 'http://github.com/hrsin' }],
    ['an unknown kind', { ...github, kind: 'myspace' }],
    ['a by-hand profile with no numbers', { ...github, kind: 'manual', metrics: ' , ' }],
    [
      'a by-hand profile with 9 numbers',
      { ...github, kind: 'manual', metrics: 'a,b,c,d,e,f,g,h,i' },
    ],
    ['an empty name', { ...github, name: '  ' }],
  ])('refuses %s', (_, form) => {
    expect(parseProfileForm(form as Record<string, string>)).toBeNull();
  });
});

describe('parseProfileForm, new kinds', () => {
  it('takes only digits for a Stack Overflow id', () => {
    const so = { ...github, kind: 'stackoverflow', link: 'https://stackoverflow.com/users/12345' };
    expect(parseProfileForm({ ...so, username: 'abc' })).toBeNull();
    expect(parseProfileForm({ ...so, username: '12345678901' })).toBeNull();
    expect(parseProfileForm({ ...so, username: '12345' })!.metrics).toEqual(
      KIND_METRICS.stackoverflow,
    );
  });

  it('gives Codeforces and dev.to their own numbers', () => {
    expect(parseProfileForm({ ...github, kind: 'codeforces' })!.metrics).toEqual([
      'rating',
      'maxRating',
      'contests',
      'solved',
    ]);
    expect(parseProfileForm({ ...github, kind: 'devto' })!.metrics).toEqual([
      'articles',
      'reactions',
      'comments',
    ]);
  });
});

describe('parseValuesForm', () => {
  const metrics = ['followers', 'profile views'];

  it('reads numbers, and a blank as missing', () => {
    expect(parseValuesForm({ 'm:followers': '12', 'm:profile views': '' }, metrics)).toEqual({
      followers: 12,
      'profile views': null,
    });
    expect(parseValuesForm({ 'm:followers': '1.25' }, metrics)).toEqual({
      followers: 1.25,
      'profile views': null,
    });
  });

  it.each(['-1', 'abc', '1e13', '1.234', 'Infinity'])('refuses the whole form for %s', (bad) => {
    expect(parseValuesForm({ 'm:followers': bad, 'm:profile views': '3' }, metrics)).toBeNull();
  });
});

describe('SEED_PROFILES', () => {
  it("are the owner's three profiles, all valid", () => {
    expect(SEED_PROFILES.map((p) => [p.kind, p.username])).toEqual([
      ['github', 'hrsin'],
      ['leetcode', 'hrsin'],
      ['manual', null],
    ]);
    expect(SEED_PROFILES[2]!.metrics).toEqual([
      'followers',
      'connections',
      'profile views',
      'post impressions',
    ]);
    expect(SEED_PROFILES[1]!.link).toBe('https://leetcode.com/u/hrsin/');
  });
});
