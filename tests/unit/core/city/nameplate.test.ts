import { expect, it } from 'vitest';
import { nameWords } from '@core/city/opening/lockup';
import measured from '@ui/city/nameplate.json';
import { cityContent } from '../../helpers/city';

it('every word of the name is measured (npm run nameplate)', () => {
  const { name } = cityContent.identity;
  const known = measured.map((m) => m.word);
  expect(known).toEqual(
    expect.arrayContaining([...nameWords(name, false), ...nameWords(name, true)]),
  );
});
