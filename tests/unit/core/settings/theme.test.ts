// @vitest-environment jsdom
/** The site's default time of day (ADR-096): choice beats default, failures read as dusk, owner only. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  bootTheme,
  parseMood,
  resolveMood,
  THEME_INK,
  THEME_KEY,
  themeOf,
} from '../../../../src/core/city/theme';
import { createSqlSettingsStore } from '../../../../src/core/settings/neonStore';
import { createMemorySettingsStore, type SettingsStore } from '../../../../src/core/settings/store';
import {
  handleThemeForm,
  THEME_CACHE,
  themeAnswer,
  themeNotice,
} from '../../../../src/core/settings/theme';

const broken = (code?: string): SettingsStore => ({
  theme: async () => Promise.reject(Object.assign(new Error('no'), { code })),
  setTheme: async () => Promise.reject(new Error('no')),
});

describe('resolveMood', () => {
  it('lets the choice beat the default', () => {
    expect(resolveMood('day', 'night')).toBe('day');
    expect(resolveMood('night', 'day')).toBe('night');
  });
  it('uses the default without a choice, and dusk without either', () => {
    expect(resolveMood(null, 'night')).toBe('night');
    expect(resolveMood(null, 'day')).toBe('day');
    expect(resolveMood('junk', undefined)).toBe('dusk');
    expect(parseMood('Night')).toBeNull();
  });
  it('takes dusk as a choice and as a default, and dresses it as night', () => {
    expect(resolveMood('dusk', 'day')).toBe('dusk');
    expect(resolveMood(null, 'dusk')).toBe('dusk');
    expect(['day', 'dusk', 'night'].map((m) => themeOf(m as 'day'))).toEqual([
      'day',
      'night',
      'night',
    ]);
  });
});

describe('themeAnswer', () => {
  it('answers the saved default, cached briefly', async () => {
    const store = createMemorySettingsStore();
    expect(await themeAnswer(store)).toEqual({ body: { theme: 'dusk' }, cache: THEME_CACHE });
    await store.setTheme('day');
    expect((await themeAnswer(store)).body).toEqual({ theme: 'day' });
  });
  it('is dusk without a database or a table', async () => {
    expect((await themeAnswer(null)).body.theme).toBe('dusk');
    expect(await themeAnswer(broken('42P01'))).toEqual({
      body: { theme: 'dusk' },
      cache: THEME_CACHE,
    });
  });
  it('is dusk, uncached, when the database fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await themeAnswer(broken())).toEqual({ body: { theme: 'dusk' }, cache: 'no-store' });
    vi.restoreAllMocks();
  });
  it('reads a junk row as nothing saved', async () => {
    const store = createSqlSettingsStore(async () => [{ v: 'dawn' }]);
    expect(await store.theme()).toBeNull();
  });
});

describe('handleThemeForm', () => {
  it('saves for the owner', async () => {
    const store = createMemorySettingsStore();
    expect(await handleThemeForm(store, ['/lab'], 'night')).toEqual({
      status: 303,
      location: '/lab/ui?theme=saved#site-theme',
    });
    expect(await store.theme()).toBe('night');
    await handleThemeForm(store, ['/lab'], 'dusk');
    expect(await store.theme()).toBe('dusk');
  });
  it('refuses a narrower scope and saves nothing', async () => {
    const store = createMemorySettingsStore();
    for (const scope of [['/lab/ui'], ['/lab/theme'], []]) {
      expect(await handleThemeForm(store, scope, 'night')).toEqual({ status: 403 });
    }
    expect(await store.theme()).toBeNull();
  });
  it('refuses bad input', async () => {
    const store = createMemorySettingsStore();
    for (const value of ['dawn', '', null, undefined]) {
      expect(await handleThemeForm(store, ['/lab'], value)).toEqual({ status: 400 });
    }
    expect(await store.theme()).toBeNull();
  });
  it('says why when it could not save', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await handleThemeForm(null, ['/lab'], 'day')).toMatchObject({
      location: '/lab/ui?theme=nodb#site-theme',
    });
    expect(await handleThemeForm(broken(), ['/lab'], 'day')).toMatchObject({
      location: '/lab/ui?theme=failed#site-theme',
    });
    vi.restoreAllMocks();
    expect(themeNotice('nodb')?.tone).toBe('error');
    expect(themeNotice('saved')?.tone).toBe('ok');
    expect(themeNotice(null)).toBeNull();
  });
});

describe('bootTheme', () => {
  const cfg = { key: THEME_KEY, url: '/api/theme', waitMs: 800, ink: THEME_INK };
  const root = document.documentElement;
  const answer = (theme: unknown) => async () => ({ ok: true, json: async () => ({ theme }) });

  async function boot(fetch: () => Promise<unknown>, chosen?: string) {
    root.removeAttribute('data-theme-wait');
    delete root.dataset.defaultTheme;
    Object.assign(root.dataset, { theme: 'night', mood: 'dusk' }); // as the HTML has it
    localStorage.clear();
    if (chosen) localStorage.setItem(THEME_KEY, chosen);
    const asked = vi.fn(fetch);
    const win = { document, localStorage, fetch: asked, setTimeout, clearTimeout } as never;
    bootTheme(win, cfg);
    return { asked, done: (win as { siteTheme?: Promise<void> }).siteTheme };
  }
  afterEach(() => vi.useRealTimers());

  it('asks nothing when the visitor has chosen', async () => {
    for (const chosen of ['day', 'night']) {
      const { asked } = await boot(answer('night'), chosen);
      expect(asked).not.toHaveBeenCalled();
      expect(root.dataset.theme).toBe(chosen);
      expect(root.dataset.mood).toBe(chosen); // not the dusk of the HTML
      expect(root.hasAttribute('data-theme-wait')).toBe(false);
    }
  });
  it('paints a chosen dusk in the colours of night, with its own picture', async () => {
    const { asked } = await boot(answer('day'), 'dusk');
    expect(asked).not.toHaveBeenCalled();
    expect(root.dataset.theme).toBe('night');
    expect(root.dataset.mood).toBe('dusk');
  });
  it.each(['night', 'dusk'])('takes a %s default without storing it', async (mood) => {
    const { done } = await boot(answer(mood));
    expect(root.hasAttribute('data-theme-wait')).toBe(true);
    await done;
    expect(root.dataset.theme).toBe('night');
    expect(root.dataset.mood).toBe(mood);
    expect(root.dataset.defaultTheme).toBe(mood);
    expect(root.hasAttribute('data-theme-wait')).toBe(false);
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
  });
  it('puts a saved day on over the dusk of the page, without storing it', async () => {
    const ink = document.createElement('meta');
    ink.name = 'theme-color';
    document.head.append(ink);
    const { done } = await boot(answer('day'));
    await done;
    expect(root.dataset.theme).toBe('day');
    expect(root.dataset.defaultTheme).toBe('day');
    expect(ink.content).toBe(THEME_INK.day);
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
    ink.remove();
  });
  it('is dusk when the request fails', async () => {
    for (const fetch of [
      async () => Promise.reject(new Error('offline')),
      async () => ({ ok: false, json: async () => ({ theme: 'day' }) }),
      answer('dawn'),
    ]) {
      const { done } = await boot(fetch);
      await done;
      expect(root.dataset.theme).toBe('night');
      expect(root.dataset.mood).toBe('dusk');
      expect(root.dataset.defaultTheme).toBeUndefined();
      expect(root.hasAttribute('data-theme-wait')).toBe(false);
    }
  });
  it('stops waiting at the limit, and ignores a late answer', async () => {
    vi.useFakeTimers();
    let late!: (r: unknown) => void;
    const { done } = await boot(() => new Promise((resolve) => (late = resolve)));
    await vi.advanceTimersByTimeAsync(cfg.waitMs);
    await done;
    expect(root.hasAttribute('data-theme-wait')).toBe(false);
    late({ ok: true, json: async () => ({ theme: 'day' }) });
    await vi.advanceTimersByTimeAsync(10);
    expect(root.dataset.theme).toBe('night');
  });
});
