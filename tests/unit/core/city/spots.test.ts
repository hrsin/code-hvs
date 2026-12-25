import { DECK, FRONT, PANEL } from '@core/city/halcyon/city/marks/deck/plan';
import { PANE, ROOM_AT } from '@core/city/halcyon/city/marks/room/plan';
import { spotOf } from '@core/city/halcyon/engine/spots';
import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';

/** 9 m from the turntable's middle, across it from the front panel, looking at the panel. */
const visitor = () => {
  const [x, y, z] = DECK.at;
  const cam = new PerspectiveCamera(50, 1.6, 0.1, 5000);
  cam.position.set(x - Math.sin(FRONT) * 9, y + 1.7, z - Math.cos(FRONT) * 9);
  cam.lookAt(x + Math.sin(FRONT) * DECK.arc, y + PANEL, z + Math.cos(FRONT) * DECK.arc);
  cam.updateMatrixWorld();
  return cam;
};

describe('where the scene says things are', () => {
  it('has the floor below the foot of the front panel, and the panel in the middle', () => {
    const s = spotOf(2, visitor(), 1440, 900)!;
    expect(s.w).toBeGreaterThan(0);
    expect(s.h).toBeGreaterThan(0);
    expect(s.x + s.w / 2).toBeCloseTo(720, 0);
  });
  it('has the space between two window bars', () => {
    const cam = new PerspectiveCamera(50, 1.6, 0.1, 5000);
    const [x, y, z] = ROOM_AT;
    cam.position.set(x + (PANE.x0 + PANE.x1) / 2, y + 1.6, z + 3);
    cam.updateMatrixWorld(); // looks down -z, straight at the window
    const s = spotOf(4, cam, 1440, 900)!;
    expect(s.x + s.w / 2).toBeCloseTo(720, 3);
    // 7.46 m away, through a lens of 50 degrees
    expect(s.w).toBeCloseTo(((PANE.x1 - PANE.x0) / 7.46 / (2 * Math.tan(Math.PI / 7.2))) * 900, 1);
  });
  it('reports nothing at the other stops, or behind the camera', () => {
    const cam = visitor();
    expect(spotOf(0, cam, 1440, 900)).toBeNull();
    expect(spotOf(1, cam, 1440, 900)).toBeNull();
    expect(spotOf(3, cam, 1440, 900)).toBeNull();
    cam.rotateY(Math.PI);
    cam.updateMatrixWorld();
    expect(spotOf(2, cam, 1440, 900)).toBeNull();
  });
});
