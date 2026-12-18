import { beforeEach, describe, expect, it } from 'vitest';
import { handleHoursAction, hoursNotice, HOURS_PATH } from '@core/hours/action';
import { createMemoryHoursStore, type HoursStore } from '@core/hours/store';
import { SEED_KINDS } from '@core/hours/forms';

const NOW = Date.UTC(2026, 11, 18, 6); // 18 Dec in India
let store: HoursStore;

beforeEach(async () => {
  store = createMemoryHoursStore();
  await store.seedKindsOnce(SEED_KINDS);
});

describe('save', () => {
  it('stores the day and goes back to it', async () => {
    const r = await handleHoursAction(
      store,
      { op: 'save', day: '2026-12-17', 'h:coding': '2.5', 'h:gaming': '' },
      NOW,
    );
    expect(r).toEqual({ status: 303, location: `${HOURS_PATH}?day=2026-12-17&saved=1` });
    expect((await store.day('2026-12-17')).coding).toBe(2.5);
  });

  it('a blank box removes what was there', async () => {
    await store.setDay('2026-12-17', { coding: 3 });
    await handleHoursAction(store, { op: 'save', day: '2026-12-17', 'h:coding': '' }, NOW);
    expect((await store.day('2026-12-17')).coding).toBeNull();
  });

  it.each([
    ['over 24 hours', { 'h:coding': '20', 'h:gaming': '5', day: '2026-12-17' }],
    ['a future day', { 'h:coding': '1', day: '2026-12-19' }],
    ['a malformed day', { 'h:coding': '1', day: '17/12/2026' }],
    ['a 0.1 step', { 'h:coding': '0.1', day: '2026-12-17' }],
  ])('refuses %s, stores nothing and says why', async (_, form) => {
    const r = await handleHoursAction(store, { op: 'save', ...form }, NOW);
    expect(r.status).toBe(303);
    expect(r.status === 303 && r.location).toMatch(/[?&]error=(hours|day)/);
    expect(await store.entries('2020-01-01')).toEqual([]);
  });

  it('a refused day keeps the day it was for, and a good save says so', async () => {
    expect(
      await handleHoursAction(store, { op: 'save', day: '2026-12-17', 'h:coding': '25' }, NOW),
    ).toEqual({ status: 303, location: `${HOURS_PATH}?day=2026-12-17&error=hours` });
    expect(
      await handleHoursAction(store, { op: 'save', day: '2026-12-19', 'h:coding': '1' }, NOW),
    ).toEqual({ status: 303, location: `${HOURS_PATH}?error=day` });
  });
});

describe('kinds', () => {
  it('adds a kind', async () => {
    const r = await handleHoursAction(store, { op: 'addKind', name: 'Reading' }, NOW);
    expect(r).toEqual({ status: 303, location: `${HOURS_PATH}#hours-kinds` });
    expect((await store.kinds()).at(-1)).toEqual({ id: 'reading', name: 'Reading' });
  });

  it('refuses a kind named GitHub and says why', async () => {
    expect(await handleHoursAction(store, { op: 'addKind', name: 'GitHub' }, NOW)).toEqual({
      status: 303,
      location: `${HOURS_PATH}?error=kind#hours-kinds`,
    });
    expect(await store.kinds()).toHaveLength(5);
  });

  it('removes a kind with its hours', async () => {
    await store.setDay('2026-12-17', { gaming: 2 });
    const r = await handleHoursAction(store, { op: 'removeKind', id: 'gaming' }, NOW);
    expect(r).toEqual({ status: 303, location: `${HOURS_PATH}#hours-kinds` });
    expect((await store.kinds()).map((k) => k.id)).not.toContain('gaming');
    expect(await store.entries('2020-01-01')).toEqual([]);
  });

  it('refuses removing an unknown kind', async () => {
    expect(await handleHoursAction(store, { op: 'removeKind', id: 'nope' }, NOW)).toEqual({
      status: 400,
    });
  });
});

it('refuses an unknown op', async () => {
  expect(await handleHoursAction(store, { op: 'drop' }, NOW)).toEqual({ status: 400 });
});

describe('hoursNotice', () => {
  it('says why a form was refused, or that the day was saved', () => {
    expect(hoursNotice('hours', null)).toEqual({
      tone: 'error',
      text: "Not saved: each box takes quarter hours from 0 to 24, and the day can't add up to more than 24.",
    });
    expect(hoursNotice('day', null)?.tone).toBe('error');
    expect(hoursNotice('kind', null)?.text).toMatch(/GitHub|All|Date/);
    expect(hoursNotice(null, '1')).toEqual({ tone: 'ok', text: 'Saved.' });
    expect(hoursNotice('nonsense', null)).toBeNull();
    expect(hoursNotice(null, null)).toBeNull();
  });
});
