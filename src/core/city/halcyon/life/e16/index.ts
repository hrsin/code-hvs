import {
  type BufferGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshPhysicalNodeMaterial,
  PlaneGeometry,
  RingGeometry,
  SRGBColorSpace,
} from 'three/webgpu';
import { streetLight } from '../../engine/air';
import type { Shared } from '../../engine/solid';
import { buildE16 } from './shape';
import { CAR } from './running-gear';
import { T } from '../../engine/tsl';
import { skin } from './skin';

const { texture, uv, positionWorld, normalWorld } = T;

/** A canvas laid over the bodywork as a sticker. */
function sticker(
  w: number,
  h: number,
  draw: (x: CanvasRenderingContext2D) => void,
): { m: MeshPhysicalNodeMaterial; t: CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  const m = new MeshPhysicalNodeMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    clearcoat: 0.6,
    roughness: 0.3,
  });
  const s = texture(t, uv());
  m.colorNode = s.rgb.mul(0.8);
  m.opacityNode = s.a;
  m.emissiveNode = s.rgb.mul(streetLight(positionWorld, normalWorld));
  return { m, t };
}

/** The car as it stands on the workshop turntable. */
export class RaceCar {
  readonly group = new Group();
  readonly triangles: number;
  private bin: { dispose(): void }[] = [];
  /** `initials` are the owner's, for the plates of the rear wing. */
  constructor(shared: Shared, initials: string) {
    const m = skin(shared);
    let n = 0;
    for (const g of buildE16()) {
      const q = new Mesh<BufferGeometry>(g, m);
      q.castShadow = q.receiveShadow = true;
      n += g.attributes.position!.count / 3;
      this.group.add(q);
      this.bin.push(g);
    }
    this.triangles = n;
    this.bin.push(m);
    const ring = sticker(512, 512, (x) => {
      x.translate(256, 256);
      x.fillStyle = '#f2efe6';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = '40px Federo';
      for (const a of [0, Math.PI]) {
        [...'SLICK E16'].forEach((ch, i) => {
          x.save();
          x.rotate(a + (i - 4) * 0.125);
          x.fillText(ch, 0, -208);
          x.restore();
        });
      }
      x.strokeStyle = '#d9a02c';
      x.lineWidth = 5;
      x.beginPath();
      x.arc(0, 0, 181, 0, 7);
      x.stroke();
    });
    const rg = new RingGeometry(0.14, 0.225, 48);
    for (const x of [-1, 1]) {
      for (const z of [CAR.front, CAR.rear]) {
        this.stick(rg, ring.m, x * (CAR.track + 0.0998), CAR.r, z, 0, (x * Math.PI) / 2);
      }
    }
    const num = sticker(256, 128, (x) => {
      x.fillStyle = '#f7f4ee';
      x.beginPath();
      x.roundRect(4, 4, 248, 120, 14);
      x.fill();
      x.fillStyle = '#121214';
      x.font = '104px Federo';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText('E16', 128, 69);
    });
    for (const x of [-1, 1]) {
      this.stick(
        new PlaneGeometry(0.2, 0.1),
        num.m,
        x * 0.4626,
        0.965,
        0.95,
        0,
        (x * Math.PI) / 2,
        6,
      );
      this.stick(new PlaneGeometry(0.17, 0.085), num.m, x * 0.578, 0.27, 0.2, 0, (x * Math.PI) / 2);
    }
    this.stick(new PlaneGeometry(0.13, 0.065), num.m, 0, 0.406, -1.03, -1.24, 0);
    // stripes swept up across the end plate, and the owner's initials
    const sash = sticker(512, 384, (x) => {
      const bar = (at: number, w: number, c: string) => {
        x.fillStyle = c;
        x.beginPath();
        x.moveTo(at, 384);
        x.bezierCurveTo(at + 70, 250, at + 190, 170, at + 330, 0);
        x.lineTo(at + 330 + w, 0);
        x.bezierCurveTo(at + 190 + w, 170, at + 70 + w, 250, at + w, 384);
        x.fill();
      };
      bar(40, 46, '#e8512f');
      bar(98, 14, '#f2efe6');
      bar(124, 7, '#f2efe6');
      x.fillStyle = '#f2efe6';
      x.font = '132px Federo';
      x.textAlign = 'right';
      x.textBaseline = 'alphabetic';
      x.fillText(initials, 500, 350);
    });
    const sheet = new PlaneGeometry(0.34, 0.255);
    for (const x of [-1, 1]) {
      this.stick(sheet, sash.m, x * 0.4608, 0.845, 1.02, 0, (x * Math.PI) / 2);
    }
    this.bin.push(ring.m, ring.t, rg, num.m, num.t, sash.m, sash.t);
  }
  private stick(
    g: BufferGeometry,
    m: MeshPhysicalNodeMaterial,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    over = 5,
  ): void {
    const q = new Mesh(g, m);
    q.position.set(x, y, z);
    q.rotation.set(rx, ry, 0, 'YXZ');
    q.renderOrder = over;
    this.group.add(q);
    this.bin.push(g);
  }
  dispose(): void {
    this.bin.forEach((b) => b.dispose());
    this.group.removeFromParent();
  }
}
