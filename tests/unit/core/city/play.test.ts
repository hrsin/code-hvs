// @vitest-environment jsdom
/** The words and numbers of flying, photographing and arriving; the flight itself is the city's. */
import { afterEach, describe, expect, it } from 'vitest';
import { ARRIVED_KEY, bootArrival } from '../../../../src/core/city/arrival';
import { edgeAdvice, kmh } from '../../../../src/core/city/flight';
import { DIALS, fromSlider, pictureName, reading, toSlider } from '../../../../src/core/city/lens';
import {
  keepSensor,
  readSensors,
  SENSORS_KEY,
  sensorNote,
} from '../../../../src/core/city/sensors';

describe('the flight panel', () => {
  it('gives the speed in steps of five, whichever way the car goes', () => {
    expect(kmh(0)).toBe(0);
    expect(kmh(80)).toBe(290);
    expect(kmh(-10)).toBe(35);
  });
  const limit = (turn: number, near = 0.5, high = false) => ({ near, turn, high });
  it('says nothing until the limit is near', () => {
    expect(edgeAdvice(undefined, false)).toBeNull();
    expect(edgeAdvice(limit(2, 0.01), false)).toBeNull();
  });
  it('points the shorter way home', () => {
    expect(edgeAdvice(limit(1), false)?.way).toBe('Turn right');
    expect(edgeAdvice(limit(-1), false)?.way).toBe('Turn left');
    expect(edgeAdvice(limit(3), false)?.way).toBe('Turn round');
    expect(edgeAdvice(limit(0.2), false)).toMatchObject({ good: true });
    expect(edgeAdvice(limit(1, 0.99), false)?.say).toBe('You have reached the edge');
  });
  it('names the key for coming down only where there are keys', () => {
    expect(edgeAdvice(limit(0, 0.5, true), false)?.way).toBe('Come down (Q)');
    expect(edgeAdvice(limit(0, 0.5, true), true)?.way).toBe('Come down');
  });
});

describe('the camera’s dials', () => {
  it('come back to the same value through the slider', () => {
    for (const d of DIALS)
      for (const v of [d.low, (d.low + d.high) / 2, d.high])
        expect(fromSlider(d, toSlider(d, v))).toBeCloseTo(v, 6);
  });
  it('read as a photographer would say it', () => {
    const lens = { mm: 35, focus: 900, blur: 0, roll: -4, rain: null, hold: true };
    expect(DIALS.map((d) => reading(d, lens))).toEqual([
      '35 mm',
      'far away',
      'off',
      '-4°',
      'as it is',
    ]);
  });
  it('name the picture after the light and the moment', () => {
    expect(pictureName('dusk', new Date('2026-12-25T14:03:20Z'))).toBe(
      'city-dusk-2026-12-25-14-03-20.png',
    );
  });
});

describe('the hidden sensors', () => {
  afterEach(() => localStorage.clear());
  it('are remembered once each, and nonsense is left out', () => {
    localStorage.setItem(SENSORS_KEY, '3,junk,9,3');
    expect(readSensors(localStorage)).toEqual([3]);
    keepSensor(localStorage, 1);
    keepSensor(localStorage, 1);
    expect(readSensors(localStorage)).toEqual([3, 1]);
  });
  it('can be found where storage is blocked', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(readSensors(blocked)).toEqual([]);
    expect(() => keepSensor(blocked, 2)).not.toThrow();
    expect(readSensors(null)).toEqual([]);
  });
  it('count up to the show', () => {
    expect(sensorNote(2, 5)).toBe('Sensor 2 of 5');
    expect(sensorNote(5, 5)).toMatch(/Look up/);
  });
});

describe('bootArrival', () => {
  const visit = (pathname: string, hash = '', calm = false, seen = false) => {
    const root = { dataset: {} as DOMStringMap };
    bootArrival(
      {
        location: { pathname, hash },
        matchMedia: () => ({ matches: calm }),
        sessionStorage: { getItem: (k: string) => (seen && k === ARRIVED_KEY ? '1' : null) },
        document: { documentElement: root },
      } as never,
      ARRIVED_KEY,
    );
    return 'arrive' in root.dataset;
  };
  it('begins above the clouds at the front door, once', () => {
    expect(visit('/')).toBe(true);
    expect(visit('/', '', false, true)).toBe(false);
  });
  it('never on the way to somewhere, nor for those who asked for less motion', () => {
    expect(visit('/about')).toBe(false);
    expect(visit('/', '#skills')).toBe(false);
    expect(visit('/', '', true)).toBe(false);
  });
});
