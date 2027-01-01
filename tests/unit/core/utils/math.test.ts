// @vitest-environment jsdom
import { clamp, lerp } from '@core/utils/math';
import { describe, expect, it } from 'vitest';

describe('clamp', () => {
  it('keeps values inside the range', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
  });

  it('tolerates swapped bounds', () => {
    expect(clamp(11, 10, 0)).toBe(10);
  });
});

describe('lerp', () => {
  it('interpolates between endpoints', () => {
    expect(lerp(0, 10, 0)).toBe(0);
    expect(lerp(0, 10, 0.5)).toBe(5);
    expect(lerp(0, 10, 1)).toBe(10);
  });
});

describe('test environment', () => {
  it('runs in jsdom', () => {
    expect(typeof document.createElement).toBe('function');
  });
});
