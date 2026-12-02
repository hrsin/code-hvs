import { createInertHandle } from '@core/scene/inertHandle';
import type { SceneEvents, SceneHandle } from '@core/scene/types';
import { QUALITY_TIERS, WAYPOINT_NAMES } from '@core/scene/types';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';

describe('scene contract', () => {
  it('names every tier and waypoint the brief requires', () => {
    expect(QUALITY_TIERS).toEqual(['high', 'medium', 'low', 'off']);
    expect(WAYPOINT_NAMES).toEqual(
      expect.arrayContaining([
        'hero',
        'projects',
        'experience',
        'skills',
        'contact',
        'lab',
        'notFound',
      ]),
    );
  });

  it('types event payloads per event name', () => {
    const handle: SceneHandle = createInertHandle();
    expectTypeOf(handle.on<'objectClick'>)
      .parameter(1)
      .parameter(0)
      .toEqualTypeOf<SceneEvents['objectClick']>();
    expectTypeOf(handle.on('ready', () => {})).toEqualTypeOf<() => void>();
  });

  it('inert handle is safe to drive and dispose', async () => {
    const handle = createInertHandle();
    const cb = vi.fn();
    handle.on('ready', cb);
    await expect(handle.setWaypoint('projects')).resolves.toBeUndefined();
    handle.scrubPath(0.5);
    handle.pause();
    handle.resume();
    expect(handle.getQuality()).toBe('off');
    expect(handle.stats().geometries).toBe(0);
    handle.dispose();
    handle.dispose();
  });
});
