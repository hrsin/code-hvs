// @vitest-environment jsdom
/** The car in the visitor's hands (ADR-141): the same flight on every screen, and what the keys and the mouse ask of it. */
import { Vector3 } from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FLIP_KEY, keepFlip, readFlip } from '@core/city/flight';
import { bend } from '@core/city/halcyon/camera/aim';
import { BOOST, Flight, REVERSE, type Stick, still, TOP } from '@core/city/halcyon/camera/flight';
import { Spring } from '@core/city/halcyon/camera/spring';
import { hall } from '@core/city/halcyon/city/marks/hall';
import { heraldTower } from '@core/city/halcyon/city/marks/skyline';
import { Hands } from '@core/city/halcyon/hands';
import { Helm } from '@core/city/halcyon/helm';
import { openSky, wallsOf } from '../../helpers/walls';

describe('a spring', () => {
  it('comes to the same place at 30 and at 144 frames a second, without swinging past', () => {
    const run = (fps: number) => {
      const s = new Spring(0, 8);
      for (let i = 0; i < fps / 2; i++) expect(s.to(1, 1 / fps)).toBeLessThanOrEqual(1);
      return s.x;
    };
    expect(run(30)).toBeCloseTo(run(144), 6);
    expect(run(30)).toBeGreaterThan(0.9); // nine tenths in 3.9 / 8 s
  });
  it('turns the shorter way round', () => {
    const s = new Spring(3, 8);
    for (let i = 0; i < 300; i++) expect(Math.abs(s.turn(-3, 1 / 60))).toBeGreaterThan(2.9);
    expect(Math.cos(s.x)).toBeCloseTo(Math.cos(3));
  });
});

describe('a stick', () => {
  it.each([
    ['at rest in the middle', 0.05, 0, 0],
    ['gentle at first', 0.3, 0, 0.099],
    ['whole at the rim', 1, 0, 1],
    ['no more than whole past it', 3, 0, 1],
  ])('is %s', (_, x, y, want) => expect(bend(x, y, 0.09)[0]).toBeCloseTo(want, 2));
  it('keeps the direction it is tipped in', () => {
    const [x, y] = bend(0.3, -0.4);
    expect(y / x).toBeCloseTo(-4 / 3);
  });
});

/** Flies for some seconds, and answers with the car. */
const fly = (f: Flight, seconds: number, s: Partial<Stick>, fps = 60): Flight => {
  for (let i = 0; i < Math.round(seconds * fps); i++) f.step(1 / fps, { ...still(), ...s });
  return f;
};
const aloft = (): Flight => {
  const f = new Flight(openSky());
  f.start(new Vector3(0, 400, 0), 0);
  return f;
};

describe('the car', () => {
  it('flies the same way at 30 and at 144 frames a second', () => {
    const [a, b] = [30, 144].map((fps) => {
      const f = aloft();
      fly(f, 2, { go: 1, turn: 0.4 }, fps);
      fly(f, 1, { boost: true, pitch: 0.5 }, fps);
      return fly(f, 1, { go: -1, lift: 1 }, fps);
    }) as [Flight, Flight];
    expect(a.pos.distanceTo(b.pos)).toBeLessThan(1); // of some 200 m
    expect(a.yaw).toBeCloseTo(b.yaw, 2);
    expect(a.speed).toBeCloseTo(b.speed, 0);
  });

  it('brakes to a stand, and only then backs up', () => {
    const f = fly(aloft(), 4, { go: 1 });
    expect(f.speed).toBeGreaterThan(TOP * 0.9);
    let least = f.pos.z;
    let stood = 0;
    for (let i = 0; i < 8 * 60; i++) {
      fly(f, 1 / 60, { go: -1 });
      if (!f.backing) {
        least = f.pos.z;
        if (Math.abs(f.speed) < 1.5) stood++;
      }
    }
    expect(stood / 60).toBeGreaterThan(0.3); // braking ends in a stop
    expect(f.backing).toBe(true);
    expect(f.speed).toBeLessThan(-REVERSE * 0.9);
    expect(f.pos.z).toBeGreaterThan(least + 50);
    fly(f, 3, { go: 1 });
    expect([f.backing, f.speed > 0]).toEqual([false, true]);
  });

  it('is faster with the boost, and never faster than that', () => {
    const f = fly(aloft(), 8, { go: 1, boost: true });
    expect(f.speed).toBeGreaterThan(TOP * 1.5);
    expect(f.speed).toBeLessThanOrEqual(BOOST * 1.01);
  });

  it('flies in at one portal of the grand station and out at the other without touching', () => {
    const walls = wallsOf((k) => {
      heraldTower(k);
      hall(k);
    });
    const f = new Flight(walls);
    f.start(new Vector3(9, 45, -1340), 0);
    let touched = 0;
    for (let i = 0; i < 8 * 30 && f.pos.z > -1660; i++) {
      fly(f, 1 / 30, { go: 1 }, 30);
      touched += +f.scraped;
    }
    expect(f.pos.z).toBeLessThan(-1650);
    expect(touched).toBe(0);
    fly(f, 0.1, {});
    f.start(new Vector3(40, 45, -1380), 0); // beside the portal there is a wall
    expect(walls.reach(f.pos, new Vector3(40, 45, -1500), 1)).toBeLessThan(1);
  });
});

describe('the helm', () => {
  const view = vi.fn();
  let helm: Helm;
  beforeEach(() => {
    view.mockClear();
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const to = { flying: () => true, tap: vi.fn(), view, leave: vi.fn() };
    helm = new Helm(document.body.appendChild(document.createElement('canvas')), to);
  });
  afterEach(() => {
    helm.dispose();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });
  const press = (code: string, on: Element = document.body, repeat = false): boolean => {
    const e = new KeyboardEvent('keydown', { code, repeat, bubbles: true });
    on.dispatchEvent(e);
    return helm.key(e);
  };

  it.each([
    [['KeyW'], { go: 1 }],
    [['ArrowDown'], { go: -1 }],
    [['KeyW', 'KeyS'], { go: 0 }],
    [['KeyW', 'ArrowUp', 'KeyD'], { go: 1, turn: 1 }], // never more than whole
    [['ArrowLeft'], { turn: -1 }],
    [['KeyQ'], { lift: -1 }],
    [['KeyE', 'ShiftLeft'], { lift: 1, boost: true }],
  ])('%j', (keys, want) => {
    for (const k of keys) expect(press(k), k).toBe(true);
    expect(helm.read(0.1, true)).toEqual({ ...still(), ...want });
    for (const code of keys) dispatchEvent(new KeyboardEvent('keyup', { code }));
    expect(helm.read(0.1, true)).toEqual(still());
  });

  it('changes the view with the space bar once a press, but not on a button, which it presses', () => {
    const button = document.body.appendChild(document.createElement('button'));
    expect(press('Space', button)).toBe(false);
    expect(view).not.toHaveBeenCalled();
    expect(press('Space')).toBe(true);
    press('Space', document.body, true);
    expect(view).toHaveBeenCalledOnce();
  });

  it('points the nose with the mouse, up for up unless it is turned round', () => {
    const at = { clientX: innerWidth / 2, clientY: 0, pointerType: 'mouse', bubbles: true };
    const move = Object.assign(new MouseEvent('pointermove', at), { pointerType: 'mouse' });
    document.querySelector('canvas')!.dispatchEvent(move);
    expect(helm.read(1, false).pitch).toBe(0); // the car is not in the visitor's hands yet
    expect(helm.read(1, true).pitch).toBeCloseTo(1);
    helm.flip = true;
    expect(helm.read(1, true).pitch).toBeCloseTo(-1);
  });
});

describe('"Mouse up points down"', () => {
  afterEach(() => localStorage.clear());
  it('is remembered, and is off where nothing can be', () => {
    expect(readFlip(localStorage)).toBe(false);
    keepFlip(localStorage, true);
    expect([localStorage.getItem(FLIP_KEY), readFlip(localStorage)]).toEqual(['1', true]);
    keepFlip(localStorage, false);
    expect(readFlip(localStorage)).toBe(false);
    const blocked = () => {
      throw new Error('blocked');
    };
    expect(() => keepFlip({ setItem: blocked }, true)).not.toThrow();
    expect([readFlip({ getItem: blocked }), readFlip(null)]).toEqual([false, false]);
  });
});

it('the arrow keys turn the projects at their stop only, never in flight', () => {
  const step = vi.fn();
  let here: 'projects' | null = 'projects';
  const w = { marksOf: { deck: { panels: { step } } }, picker: { leave: vi.fn() } };
  const canvas = document.createElement('canvas');
  const hands = new Hands(canvas, w as never, {} as never, { here: () => here } as never);
  const right = () =>
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  right();
  expect(step).toHaveBeenCalledWith(1);
  here = null; // in the air, as scene.ts says it
  right();
  expect(step).toHaveBeenCalledOnce();
  hands.dispose();
});
