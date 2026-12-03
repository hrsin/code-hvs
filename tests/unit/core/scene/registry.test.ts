import { SCENE_PROPS } from '@core/content/types';
import { sceneObject, sceneObjects, SINGULARITY_TOAST } from '@core/scene/props/registry';
import { describe, expect, it } from 'vitest';

const data = {
  billboards: [
    {
      slug: 'verse-job-tracker',
      title: 'Verse',
      detail: 'React',
      route: '/projects/verse-job-tracker',
    },
  ],
};

describe('scene object registry', () => {
  it('covers every §4 prop with a unique id and a meaningful label', () => {
    const objs = sceneObjects(data, { labTeaser: true });
    expect(new Set(objs.map((o) => o.prop))).toEqual(new Set(SCENE_PROPS));
    expect(new Set(objs.map((o) => o.id)).size).toBe(objs.length);
    for (const o of objs) {
      expect(o.label.length).toBeGreaterThan(3);
      expect(o.description).toMatch(/\.$/);
    }
  });

  it('routes match Brief §4', () => {
    const r = (id: string) => sceneObject(id, data, { labTeaser: true }).route;
    expect(r('workstation')).toBe('/skills');
    expect(r('orion-ev')).toBe('/experience');
    expect(r('lidar-scanner')).toBe('/projects/driverless-perception');
    expect(r('pcb-tower')).toBe('/projects/six-layer-ecu');
    expect(r('can-stream')).toBe('/projects/lap-analysis-toolchain');
    expect(r('battery-tower')).toBe('/experience#bms');
    expect(r('trophy')).toBe('/experience#achievements');
    expect(r('billboard-verse-job-tracker')).toBe('/projects/verse-job-tracker');
    expect(r('singularity')).toBe('/lab');
  });

  it('singularity falls back to the coming-online toast without the lab teaser', () => {
    const s = sceneObject('singularity', data, { labTeaser: false });
    expect(s.route).toBe('');
    expect(s.label).toBe(SINGULARITY_TOAST);
  });

  it('unknown ids throw', () => {
    expect(() => sceneObject('nope', data, {})).toThrow();
  });
});
