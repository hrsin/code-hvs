import { describe, expect, it } from 'vitest';
import { floorAt } from '@core/city/about/lift';

describe('the lift', () => {
  it('waits at the top until the second role comes near', () =>
    expect(floorAt([300, 900, 1500], 400)).toBe(0));
  it('is half way when the next role is at the reading line', () =>
    expect(floorAt([-200, 400, 1000], 400)).toBe(0.5));
  it('ends at the last floor', () => expect(floorAt([-900, -300, 100], 400)).toBe(2));
  it('stays put with one role or none', () => {
    expect(floorAt([-900], 400)).toBe(0);
    expect(floorAt([], 400)).toBe(0);
  });
});
