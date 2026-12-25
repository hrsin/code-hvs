import { readFileSync } from 'node:fs';
import { css } from '@core/city/halcyon/city/marks/billboard-plan';
import { SKILL_HUES } from '@core/city/halcyon/city/marks/skill-hues';
import { markOf, type Look } from '@core/city/about/helix/renderer';
import { expect, it } from 'vitest';

it("has a colour for every category of the skills' tree, and brings no three.js", () => {
  expect(SKILL_HUES).toHaveLength(5);
  expect(new Set(SKILL_HUES.map(css)).size).toBe(SKILL_HUES.length);
  expect(readFileSync('src/core/city/halcyon/city/marks/skill-hues.ts', 'utf8')).not.toMatch(
    /import (?!type)/,
  );
});

it('gives a chosen category its own colour, and the mark to anything else', () => {
  const look = {
    mark: [238, 191, 98],
    marks: [
      [1, 2, 3],
      [4, 5, 6],
    ],
  } as unknown as Look;
  expect(markOf(look, 1)).toEqual([4, 5, 6]);
  expect(markOf(look, -1)).toEqual([238, 191, 98]);
  expect(markOf(look, 9)).toEqual([238, 191, 98]); // more categories than colours
});

it("has a colour for each of the site's own categories", () => {
  const file = JSON.parse(readFileSync('src/content/skills/skills.json', 'utf8')) as {
    groups: unknown[];
  };
  expect(file.groups).toHaveLength(SKILL_HUES.length);
});
