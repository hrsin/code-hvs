import { readFileSync } from 'node:fs';
import { css } from '@core/city/halcyon/city/marks/billboard-plan';
import { SKILL_HUES } from '@core/city/halcyon/city/marks/skill-hues';
import { expect, it } from 'vitest';

it("has a colour for every category of the skills' tree, and brings no three.js", () => {
  expect(SKILL_HUES).toHaveLength(5);
  expect(new Set(SKILL_HUES.map(css)).size).toBe(SKILL_HUES.length);
  expect(readFileSync('src/core/city/halcyon/city/marks/skill-hues.ts', 'utf8')).not.toMatch(
    /import (?!type)/,
  );
});
