import { SIGN_TEXTS } from '@core/scene/world/signage';
import { describe, expect, it } from 'vitest';

/** Real brands and franchise names that must never appear on scene signage (CLAUDE.md §2). */
const BANNED =
  /coca|cola|amazon|sony|nike|pepsi|google|apple|samsung|toyota|honda|nvidia|tesla|atari|tdk|mcdonald|starbucks|microsoft|netflix|warhammer|tyrell|arasaka|militech|weyland|yutani|spacex|imperium|aquila|blade ?runner|cyberpunk|dune|interstellar/i;

describe('signage texts', () => {
  it('are original (no brands or franchise names)', () => {
    for (const s of SIGN_TEXTS) expect(s.text, s.text).not.toMatch(BANNED);
  });
  it('flicker / scroll modes are the only animations', () => {
    for (const s of SIGN_TEXTS) expect([0, 1, 2]).toContain(s.anim);
  });
});
