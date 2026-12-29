import { describe, expect, it } from 'vitest';
import { collectsEvents } from '@core/analytics/devGuard';

describe('collectsEvents', () => {
  it('always collects in a build (the live site, preview, e2e)', () => {
    expect(collectsEvents({ dev: false, optIn: undefined })).toBe(true);
    expect(collectsEvents({ dev: false, optIn: '0' })).toBe(true);
  });

  it('writes nothing from the dev server unless ANALYTICS_IN_DEV=1', () => {
    expect(collectsEvents({ dev: true, optIn: undefined })).toBe(false);
    expect(collectsEvents({ dev: true, optIn: '' })).toBe(false);
    expect(collectsEvents({ dev: true, optIn: '0' })).toBe(false);
    expect(collectsEvents({ dev: true, optIn: 'true' })).toBe(false);
    expect(collectsEvents({ dev: true, optIn: '1' })).toBe(true);
    expect(collectsEvents({ dev: true, optIn: ' 1 ' })).toBe(true);
  });
});
