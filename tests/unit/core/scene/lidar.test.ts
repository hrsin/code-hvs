import { describe, expect, it } from 'vitest';
import { lidarReturns } from '@core/scene/props/lidar';
import { STREET_Y } from '@core/scene/world/layout';
import { generateSkyline } from '@core/scene/world/skylineLayout';

describe('lidarReturns', () => {
  const origin = [0, 1.35, -4.2];
  const r = lidarReturns(origin, generateSkyline().flat(), 4000);

  it('fills the buffer with finite returns ahead of the sensor', () => {
    expect(r.count).toBe(4000);
    for (let i = 0; i < r.count; i++) {
      const [x, y, z] = [r.pos[i * 3]!, r.pos[i * 3 + 1]!, r.pos[i * 3 + 2]!];
      expect(Number.isFinite(x + y + z)).toBe(true);
      expect(z).toBeLessThan(origin[2]!);
      expect(y).toBeGreaterThanOrEqual(STREET_Y - 1e-3);
      expect(Math.abs(r.az[i]!)).toBeLessThanOrEqual(1);
    }
  });

  it('hits facades above the deck line, not only the street', () => {
    let high = 0;
    for (let i = 0; i < r.count; i++) if (r.pos[i * 3 + 1]! > -10) high++;
    expect(high / r.count).toBeGreaterThan(0.1);
  });

  it('is deterministic', () => {
    expect(lidarReturns(origin, generateSkyline().flat(), 50).pos).toEqual(
      lidarReturns(origin, generateSkyline().flat(), 50).pos,
    );
  });
});
