// @vitest-environment node
// Astro's container renders .astro components only outside jsdom.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import ProfileCard from '@ui/lab/ProfileCard.astro';
import ProfileForm from '@ui/lab/ProfileForm.astro';
import { profileCards } from '@core/profiles/cards';
import type { Profile } from '@core/profiles/types';

const NOW = Date.UTC(2026, 11, 18, 12);
const leetcode: Profile = {
  id: 2,
  name: 'LeetCode',
  link: 'https://leetcode.com/u/hrsin/',
  kind: 'leetcode',
  username: 'hrsin',
  metrics: ['solved', 'contestRating'],
  lastError: 'leetcode.com answered 403',
  updatedAt: NOW,
};
const [card] = profileCards(
  [leetcode],
  new Map([
    [
      2,
      [
        { day: '2026-12-10', values: { solved: 11, contestRating: null } },
        { day: '2026-12-18', values: { solved: 14, contestRating: null } },
      ],
    ],
  ]),
  NOW,
);

describe('ProfileCard', () => {
  it('shows values, a missing one as a dash, the weekly change and the last error', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileCard, { props: { card } });
    expect(html).toContain('LeetCode');
    expect(html).toContain('href="https://leetcode.com/u/hrsin/"');
    expect(html).toMatch(/>\s*14\s*</);
    expect(html).toContain('+3');
    expect(html).toMatch(/>\s*–\s*</);
    expect(html).toContain('contest rating');
    expect(html).toContain("Couldn't update: leetcode.com answered 403");
    expect(html).toContain('Updated 2026-12-18');
    expect(html).toContain('value="refresh"');
    expect(html).toMatch(/name="m:solved"[^>]*value="14"|value="14"[^>]*name="m:solved"/);
  });

  it('says when a profile has never updated, and offers no refresh for a by-hand one', async () => {
    const container = await AstroContainer.create();
    const [empty] = profileCards(
      [{ ...leetcode, kind: 'manual', username: null, lastError: null, updatedAt: null }],
      new Map(),
      NOW,
    );
    const html = await container.renderToString(ProfileCard, { props: { card: empty } });
    expect(html).toContain('Not updated yet');
    expect(html).not.toContain('value="refresh"');
    expect(html).not.toContain("Couldn't update");
  });
});

describe('ProfileForm', () => {
  it('fills in an existing profile for editing', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ProfileForm, { props: { profile: leetcode } });
    expect(html).toContain('value="edit"');
    expect(html).toContain('value="hrsin"');
    expect(html).toMatch(/<option[^>]*value="leetcode"[^>]*selected/);
  });
});
