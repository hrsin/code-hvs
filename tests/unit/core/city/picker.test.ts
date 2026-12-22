import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Picker, type Target } from '@core/city/engine/picker';

const at = (id: string, z: number): Target => ({
  id,
  label: id,
  section: 'skills',
  volume: new THREE.Sphere(new THREE.Vector3(0, 0, z), 1),
});
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
camera.updateMatrixWorld();
const over = (p: Picker, ui = false) => p.move(50, 50, 100, 100, ui);

describe('Picker', () => {
  it('reports a target once, and that it is gone when the pointer moves onto the overlay', () => {
    const p = new Picker([at('tower', -10)]);
    over(p);
    expect(p.update(camera, 0.016)).toBe(true);
    expect(p.info()?.id).toBe('tower');
    expect(p.update(camera, 0.016)).toBe(false);
    over(p, true);
    expect(p.update(camera, 0.016)).toBe(true);
    expect(p.info()).toBeNull();
  });

  it('reports it gone when the pointer leaves the window', () => {
    const p = new Picker([at('tower', -10)]);
    over(p);
    p.update(camera, 0.016);
    p.leave();
    expect(p.update(camera, 0.016)).toBe(true);
    expect(p.info()).toBeNull();
  });

  it('leaves out the exception, even one already hovered, and finds what is behind it', () => {
    const p = new Picker([at('tower', -10), at('moon', -30)]);
    over(p);
    p.update(camera, 0.016);
    expect(p.update(camera, 0.016, 'tower')).toBe(true);
    expect(p.current).toBeNull();
    over(p);
    p.update(camera, 0.016, 'tower');
    expect(p.current?.id).toBe('moon');
  });
});
