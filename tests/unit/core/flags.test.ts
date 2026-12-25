import { describe, expect, it } from 'vitest';
import {
  applyLabFlagChange,
  createFlagReader,
  envKey,
  envOverrides,
  FLAG_NAMES,
  parseLabFlags,
  resolveFlags,
  serializeLabFlags,
  withLabOverrides,
  type Flags,
} from '@core/flags';
import flagsJson from '@content/content.yaml?part=flags';
import { flagsSchema } from '@core/content/types';

const defaults: Flags = {
  aiChat: false,
  sceneThemeSwitcher: false,
  soundFx: false,
  labTeaser: true,
  webgpu: false,
  gyro: false,
};

describe('flags', () => {
  it('the content file lists exactly the declared flags', () => {
    expect(Object.keys(flagsSchema.parse(flagsJson)).sort()).toEqual([...FLAG_NAMES].sort());
  });

  it('maps names to PUBLIC_FLAG_* keys', () => {
    expect(envKey('aiChat')).toBe('PUBLIC_FLAG_AI_CHAT');
    expect(envKey('sceneThemeSwitcher')).toBe('PUBLIC_FLAG_SCENE_THEME_SWITCHER');
    expect(envKey('webgpu')).toBe('PUBLIC_FLAG_WEBGPU');
  });

  it('reads clear env values and ignores the rest', () => {
    expect(
      envOverrides({
        PUBLIC_FLAG_AI_CHAT: 'true',
        PUBLIC_FLAG_LAB_TEASER: '0',
        PUBLIC_FLAG_SOUND_FX: 'maybe',
        PUBLIC_FLAG_GYRO: '',
        PUBLIC_FLAG_UNKNOWN: '1',
        AI_CHAT: '1',
      }),
    ).toEqual({ aiChat: true, labTeaser: false });
  });

  it('parses and serialises the lab cookie, dropping junk', () => {
    expect(parseLabFlags('aiChat:1,soundFx:0')).toEqual({ aiChat: true, soundFx: false });
    expect(parseLabFlags('aiChat:yes,evil:1,__proto__:1,:1,gyro')).toEqual({});
    expect(parseLabFlags('aiChat:1,'.repeat(100))).toEqual({});
    expect(parseLabFlags(undefined)).toEqual({});
    expect(serializeLabFlags({ soundFx: false, aiChat: true })).toBe('aiChat:1,soundFx:0');
    expect(serializeLabFlags({})).toBe('');
  });

  it('precedence: content.yaml < env < lab, with the source of each value', () => {
    const r = resolveFlags({
      defaults,
      env: { aiChat: true, labTeaser: false },
      lab: { aiChat: false, gyro: true },
    });
    expect(r.aiChat).toEqual({ on: false, source: 'lab' });
    expect(r.gyro).toEqual({ on: true, source: 'lab' });
    expect(r.labTeaser).toEqual({ on: false, source: 'env' });
    expect(r.webgpu).toEqual({ on: false, source: 'content.yaml' });
  });

  it('lab overrides on resolved flags keep env sources elsewhere', () => {
    const base = resolveFlags({ defaults, env: { webgpu: true } });
    const r = withLabOverrides(base, { aiChat: true });
    expect(r.aiChat).toEqual({ on: true, source: 'lab' });
    expect(r.webgpu).toEqual({ on: true, source: 'env' });
    expect(base.aiChat.source).toBe('content.yaml'); // not mutated
  });

  it('isEnabled / enabled', () => {
    const f = createFlagReader(resolveFlags({ defaults, lab: { aiChat: true } }));
    expect(f.isEnabled('aiChat')).toBe(true);
    expect(f.isEnabled('soundFx')).toBe(false);
    expect(f.enabled()).toEqual(['aiChat', 'labTeaser']);
  });

  it('panel changes: on, off, reset; anything else is refused', () => {
    expect(applyLabFlagChange({}, 'aiChat', 'on')).toEqual({ aiChat: true });
    expect(applyLabFlagChange({ aiChat: true }, 'aiChat', 'off')).toEqual({ aiChat: false });
    expect(applyLabFlagChange({ aiChat: true, gyro: false }, 'aiChat', 'reset')).toEqual({
      gyro: false,
    });
    expect(applyLabFlagChange({}, 'nope', 'on')).toBeNull();
    expect(applyLabFlagChange({}, 'aiChat', 'toggle')).toBeNull();
    expect(applyLabFlagChange({}, null, null)).toBeNull();
  });
});
