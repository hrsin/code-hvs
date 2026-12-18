import { describe, expect, it } from 'vitest';
import {
  isDay,
  kindId,
  ownerToday,
  parseHoursForm,
  parseKindForm,
  SEED_KINDS,
} from '@core/hours/forms';

const kinds = SEED_KINDS;

describe('ownerToday', () => {
  it('is the date in India', () => {
    expect(ownerToday(Date.UTC(2026, 11, 18, 20))).toBe('2026-12-19');
    expect(ownerToday(Date.UTC(2026, 11, 18, 10))).toBe('2026-12-18');
  });
});

describe('isDay', () => {
  const today = '2026-12-18';
  it.each(['2026-12-18', '2020-01-01', '2024-02-29'])('accepts %s', (d) =>
    expect(isDay(d, today)).toBe(true),
  );
  it.each(['2026-02-30', '2019-12-31', '2026-12-19', '2026-1-5', '', 'today'])('refuses %s', (d) =>
    expect(isDay(d, today)).toBe(false),
  );
});

describe('parseHoursForm', () => {
  it('reads quarter hours, and a blank as not recorded', () => {
    expect(
      parseHoursForm({ 'h:coding': '2.5', 'h:gaming': '', 'h:youtube': '0.75' }, kinds),
    ).toEqual({
      coding: 2.5,
      gaming: null,
      youtube: 0.75,
    });
  });
  it('leaves out a kind the form did not send (a form opened before that kind was added)', () => {
    expect(parseHoursForm({ 'h:coding': '1' }, kinds)).toEqual({ coding: 1 });
  });
  it.each([['0.1'], ['-1'], ['25'], ['abc'], ['1e1']])('refuses %s', (v) =>
    expect(parseHoursForm({ 'h:coding': v }, kinds)).toBeNull(),
  );
  it('refuses a day over 24 hours', () =>
    expect(parseHoursForm({ 'h:coding': '13', 'h:gaming': '12' }, kinds)).toBeNull());
  it('accepts exactly 24', () =>
    expect(parseHoursForm({ 'h:coding': '12', 'h:gaming': '12' }, kinds)).not.toBeNull());
});

describe('kinds', () => {
  it('makes an id from a name', () => {
    expect(kindId('Deep Work!')).toBe('deep-work');
    expect(parseKindForm({ name: ' Reading ' }, kinds)).toEqual({ id: 'reading', name: 'Reading' });
  });
  it.each(['GitHub', 'all', 'Date', 'date!', 'Coding', '!!!', '', 'x'.repeat(25)])(
    'refuses %j',
    (name) => expect(parseKindForm({ name }, kinds)).toBeNull(),
  );
  it('refuses a 13th kind', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ id: `k${i}`, name: `K${i}` }));
    expect(parseKindForm({ name: 'Reading' }, many)).toBeNull();
  });
  it("seeds the chart's five hour kinds", () =>
    expect(SEED_KINDS.map((k) => k.id)).toEqual([
      'coding',
      'gaming',
      'youtube',
      'socials',
      'relaxing',
    ]));
});
