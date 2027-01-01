import { BufferAttribute, BufferGeometry } from 'three/webgpu';

/** What a face of the backdrop is, for its one material (backdrop-material.ts). */
export const FACE = { rock: 0, built: 1, lamp: 2, water: 3 } as const;
export type Face = (typeof FACE)[keyof typeof FACE];

export type P3 = readonly [number, number, number];
export type P2 = readonly [number, number];

/** How the faces of one thing are drawn. */
export interface Look {
  face: Face;
  /** How far it stands out from the sky behind it: 1 a near shadow, 0 nothing. Distance, told by air alone. */
  depth: number;
  /** How much of it there is at a height: a top that is lost in cloud, a soft edge. */
  cover?: (y: number) => number;
}

/**
 * Collects the faces of the backdrop in the order they are painted, the farthest first. Nothing here writes depth, so
 * that order is all that decides what covers what: a thing is added after whatever stands behind it.
 */
export class Sheet {
  private pos: number[] = [];
  private normal: number[] = [];
  private far: number[] = [];
  private at: number[] = [];
  private index: number[] = [];

  point(p: P3, n: P3, at: P2, l: Look, cover = l.cover?.(p[1]) ?? 1): number {
    this.pos.push(...p);
    this.normal.push(...n);
    this.far.push(l.depth, cover, l.face);
    this.at.push(...at);
    return this.pos.length / 3 - 1;
  }

  /** Two triangles between four points, given round the edge. */
  join(a: number, b: number, c: number, d: number): void {
    this.index.push(a, b, c, a, c, d);
  }

  get triangles(): number {
    return this.index.length / 3;
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    const set = (name: string, v: number[], n: number): void => {
      g.setAttribute(name, new BufferAttribute(new Float32Array(v), n));
    };
    set('position', this.pos, 3);
    set('normal', this.normal, 3);
    set('aFar', this.far, 3);
    set('aAt', this.at, 2);
    g.setIndex(new BufferAttribute(new Uint16Array(this.index), 1));
    return g;
  }
}
