import { createHoverGlow, glowMeshes, MAX_SHELLS } from '@core/scene/hoverGlow';
import { neonMegacity } from '@core/scene/themes/neonMegacity';
import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  type ShaderMaterial,
} from 'three';
import { describe, expect, it } from 'vitest';

function prop() {
  const g = new Group();
  const geo = new BoxGeometry();
  g.add(new Mesh(geo, new MeshBasicMaterial()));
  g.add(new Mesh(geo, new MeshBasicMaterial({ visible: false }))); // hit proxy
  g.add(new InstancedMesh(geo, new MeshBasicMaterial(), 4));
  return g;
}

describe('hover glow', () => {
  it('shells only visible, non-instanced meshes and shares their geometry', () => {
    const g = prop();
    const meshes = glowMeshes(g);
    expect(meshes).toHaveLength(1);
    const glow = createHoverGlow(neonMegacity);
    glow.setTarget(g);
    expect(glow.shellCount).toBe(1);
    const shell = meshes[0]!.children[0] as Mesh;
    expect(shell.geometry).toBe(meshes[0]!.geometry);
    expect(glowMeshes(g)).toHaveLength(1); // shells are never shelled again
  });

  it('caps the shell count for detailed props', () => {
    const g = new Group();
    for (let i = 0; i < MAX_SHELLS + 10; i++)
      g.add(new Mesh(new BoxGeometry(), new MeshBasicMaterial()));
    expect(glowMeshes(g)).toHaveLength(MAX_SHELLS);
  });

  it('fades in, fades out, then removes its shells', () => {
    const g = prop();
    const glow = createHoverGlow(neonMegacity);
    glow.setTarget(g);
    const mat = (glowMeshes(g)[0]!.children[0] as Mesh).material as ShaderMaterial;
    for (let i = 0; i < 20; i++) glow.update(0.05);
    expect(mat.uniforms.uStrength!.value).toBe(1);
    glow.setTarget(null);
    glow.update(0.05);
    expect(glow.shellCount).toBe(1); // still fading
    for (let i = 0; i < 20; i++) glow.update(0.05);
    expect(mat.uniforms.uStrength!.value).toBe(0);
    expect(glow.shellCount).toBe(0);
  });

  it('shells several targets at once within one shared budget', () => {
    const a = prop();
    const b = prop();
    const glow = createHoverGlow(neonMegacity, true);
    glow.setTarget([a, b]);
    expect(glow.shellCount).toBe(2);
    glow.setTarget([a, b]); // same list: no rebuild
    expect(glowMeshes(a)[0]!.children).toHaveLength(1);
    const big = new Group();
    for (let i = 0; i < MAX_SHELLS; i++)
      big.add(new Mesh(new BoxGeometry(), new MeshBasicMaterial()));
    glow.setTarget([big, a]);
    expect(glow.shellCount).toBe(MAX_SHELLS);
    glow.setTarget([]);
    glow.update(0.05);
    expect(glow.shellCount).toBe(0);
    glow.dispose();
  });

  it('switches straight to a new target and cleans up on dispose', () => {
    const a = prop();
    const b = prop();
    const glow = createHoverGlow(neonMegacity, true);
    glow.setTarget(a);
    glow.setTarget(b);
    expect(glowMeshes(a)[0]!.children).toHaveLength(0);
    expect(glow.shellCount).toBe(1);
    glow.dispose();
    expect(glowMeshes(b)[0]!.children).toHaveLength(0);
  });
});
