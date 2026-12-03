/** Background colour, exponential fog and the three lights every material shares. */
import { AmbientLight, Color, DirectionalLight, FogExp2, HemisphereLight } from 'three';
import type { SceneTheme } from '../types';
import type { WorldContext, WorldPart } from './types';

export function createLighting(ctx: WorldContext): WorldPart {
  const ambient = new AmbientLight();
  const hemi = new HemisphereLight();
  const key = new DirectionalLight();
  key.name = 'key-light';
  ctx.root.add(ambient, hemi, key);
  const background = new Color();
  const fog = new FogExp2(0x000000, 0);
  ctx.scene.background = background;
  ctx.scene.fog = fog;

  const applyTheme = (t: SceneTheme) => {
    background.set(t.background);
    fog.color.set(t.fog.color);
    fog.density = t.fog.density;
    ambient.color.set(t.ambient.color);
    ambient.intensity = t.ambient.intensity;
    hemi.color.set(t.hemi.sky);
    hemi.groundColor.set(t.hemi.ground);
    hemi.intensity = t.hemi.intensity;
    key.color.set(t.key.color);
    key.intensity = t.key.intensity;
    key.position.set(...t.key.position);
  };
  applyTheme(ctx.theme);
  return { applyTheme };
}
