import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshPhysicalNodeMaterial,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  Sprite,
  SpriteNodeMaterial,
  SRGBColorSpace,
  type Material,
} from 'three/webgpu';
import { T } from '../engine/tsl';
import { airFade, lightOnly, U } from '../engine/air';
import type { GlowGrid } from '../engine/glow';
import type { Shared } from '../engine/solid';
import { typeNamed, type Livery } from './fleet';
import { finishes } from './fleet/finish';
import { dressed, Herd } from './fleet/coat';
import type { Lamp, Part, Shape } from './fleet/parts';
const {
  vec3,
  float,
  texture,
  positionLocal,
  normalLocal,
  normalWorld,
  uniform,
  uv,
  length,
  exp,
  max,
  smoothstep,
} = T;

/** One vehicle at full detail: clearcoat, see-through glass, riders, number plate and lamp halos. Nose towards -z. */
export class Vehicle {
  readonly group = new Group();
  readonly body = new Group();
  readonly thrust = uniform(0);
  private own: { dispose(): void }[] = [];

  constructor(
    name: string,
    plate: string,
    { scans }: Shared,
    glow: GlowGrid,
    livery?: Livery,
    coat: MeshStandardNodeMaterial | null = null,
  ) {
    const type = typeNamed(name);
    const shape = type.build(coat ? 1 : 0);
    if (coat) {
      // one piece under the shared paint: no clear coat, riders or number plate, too small to miss on a phone
      const herd = dressed(new Herd(shape, coat, 1), [livery ?? type.liveries[0]!]);
      herd.setMatrixAt(0, new Matrix4());
      herd.mesh.castShadow = true;
      this.body.add(herd.mesh);
      this.own.push(herd);
      this.lit(shape);
      return;
    }
    const [a, b, c] = (livery ?? type.liveries[0]!).map((v) => uniform(new Color(...v)));
    const f = finishes({
      p: positionLocal,
      n: normalLocal,
      world: normalWorld,
      paint: a,
      second: b,
      neon: c,
      shape,
      scans,
      glow,
    });
    for (const [part, g] of Object.entries(shape.parts) as [
      Part,
      NonNullable<(typeof shape.parts)[Part]>,
    ][]) {
      const m = this.material(part, shape.blackout);
      const q = f[part];
      const mesh = new Mesh(g, m);
      m.colorNode = q.colour;
      m.roughnessNode = q.rough;
      m.metalnessNode = q.metal;
      m.emissiveNode = q.light;
      m.aoNode = q.shade;
      mesh.receiveShadow = part !== 'glass' || shape.blackout;
      mesh.castShadow = part === 'paint' || part === 'second' || part === 'dark'; // trim and lamps add nothing to the shadow's outline
      if (part === 'glass' && !shape.blackout) mesh.renderOrder = 20;
      this.body.add(mesh);
      this.own.push(g, m);
    }
    if (shape.plate) this.plate(plate, ...shape.plate);
    this.lit(shape);
  }

  private lit(shape: Shape): void {
    this.halos(shape.heads, [1.1, 0.74, 0.38]);
    this.halos(shape.tails, [1.0, 0.07, 0.03]);
    this.group.add(this.body);
  }

  private material(part: Part, blackout: boolean): MeshStandardNodeMaterial {
    if (part === 'glass' && !blackout) {
      return new MeshPhysicalNodeMaterial({
        transparent: true,
        opacity: 0.36,
        side: DoubleSide,
        depthWrite: false,
      });
    }
    if (part !== 'paint' && part !== 'second') return new MeshStandardNodeMaterial();
    const m = new MeshPhysicalNodeMaterial({ clearcoat: 1, clearcoatRoughness: 0.05 });
    m.clearcoatNode = float(0.85);
    return m;
  }

  private plate(text: string, px: number, py: number, pz: number): void {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 112;
    const x = c.getContext('2d')!;
    x.fillStyle = '#12181d';
    x.fillRect(0, 0, 256, 112);
    x.strokeStyle = '#c99a4c';
    x.lineWidth = 6;
    x.strokeRect(7, 7, 242, 98);
    x.fillStyle = '#e6b765';
    x.textAlign = 'center';
    x.font = '700 58px "Federo", sans-serif';
    x.fillText(text, 128, 80);
    x.font = '18px "Federo", sans-serif';
    x.fillText('HALCYON', 128, 29);
    const t = new CanvasTexture(c);
    const m = new MeshStandardNodeMaterial({ roughness: 0.45 });
    const g = new PlaneGeometry(0.5, 0.22);
    const s = texture(t).rgb;
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    m.colorNode = s;
    m.emissiveNode = s.mul(vec3(1, 0.7, 0.4)).mul(U.lamps.mul(0.8));
    const q = new Mesh(g, m);
    q.position.set(px, py, pz + 0.02);
    this.body.add(q);
    this.own.push(t, m, g);
  }

  private halos(at: readonly Lamp[], c: [number, number, number]): void {
    const m = new SpriteNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const r = length(uv().sub(0.5)).mul(2);
    lightOnly(m as never);
    m.colorNode = vec3(...c)
      .mul(exp(r.mul(-6)).add(exp(r.mul(-26)).mul(1.6)))
      .mul(smoothstep(1, 0.6, r))
      .mul(U.lamps)
      .mul(airFade())
      .mul(max(this.thrust.mul(0.5).add(1), 0));
    this.own.push(m);
    for (const l of at) {
      const s = new Sprite(m as unknown as SpriteNodeMaterial & Material);
      s.position.set(...l.p);
      s.scale.setScalar(l.size);
      this.body.add(s);
    }
  }
  dispose(): void {
    this.own.forEach((o) => o.dispose());
    this.group.removeFromParent();
  }
}
