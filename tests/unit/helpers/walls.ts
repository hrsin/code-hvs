// What a flying car asks of the city's walls: open sky, or a place built for the test.
import { Group, Mesh } from 'three/webgpu';
import { Kit } from '@core/city/halcyon/city/kit';
import { geometries } from '@core/city/halcyon/city/kit-geometry';
import { Walls } from '@core/city/halcyon/city/walls';

/** Nothing anywhere. */
export const openSky = (): Walls => new Walls([], [], new Set());

/** Only what `make` builds. */
export function wallsOf(make: (k: Kit) => void): Walls {
  const k = new Kit();
  make(k);
  const place = new Group();
  geometries(k).forEach((g) => place.add(new Mesh(g)));
  return new Walls([], [place], new Set());
}
