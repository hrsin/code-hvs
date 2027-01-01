import { BufferAttribute, type BufferGeometry } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tube as pipe } from '../../life/loft';
import { lineWidth, neonLine } from '../../life/signs';
import { Kit, type P3 } from '../kit';
import { AMBER, HEADING, hueOf, MARK, PANE, RAIL, THREAD } from './billboard-plan';
import type { Scale } from './billboard-time';
import { roll } from './billboard-words';

const dim = (c: P3, k: number): P3 => [c[0] * k, c[1] * k, c[2] * k];
/** Across the curve, at a place on the thread, and how high its rail is there. */
export const across = (s: number): number => s * THREAD.turn * PANE.r;
export const railAt = (s: number): number => RAIL - THREAD.fall * s;

const YEAR = 3.9;

/** Collects bent glass tube of several colours as one geometry. */
class Tubes {
  private list: BufferGeometry[] = [];
  constructor(private r: number) {}
  add(g: BufferGeometry, h: P3): void {
    const n = g.attributes.position!.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set(h, i * 3);
    g.setAttribute('aHue', new BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    this.list.push(roll(g.index ? g.toNonIndexed() : g, this.r));
  }
  /** A run from corner to corner, in pieces short enough to follow the curve. */
  run(a: P3, b: P3, r: number, h: P3, sides = 6): void {
    const n = Math.max(1, Math.round(Math.abs(a[0] - b[0]) / 1.6));
    const path = Array.from(
      { length: n + 1 },
      (_, q) => a.map((v, z) => v + ((b[z]! - v) * q) / n) as unknown as P3,
    );
    this.add(pipe(path, r, n * 2, false, sides), h);
  }
  words(text: string, x: number, y: number, size: number, h: P3): void {
    const tubes: BufferGeometry[] = [];
    neonLine(new Kit(), tubes, text, x - lineWidth(text, size) / 2, y, size, true, 0.026);
    for (const t of tubes) this.add(t, h);
  }
  done(): BufferGeometry {
    const g = mergeGeometries(this.list)!;
    this.list.forEach((l) => l.dispose());
    return g;
  }
}

/** What stands still: the word over the thread with its rules, and the ring that reads the time. */
export function stillNeon(): BufferGeometry {
  const t = new Tubes(HEADING.r);
  t.words('EXPERIENCE', 0, HEADING.y, HEADING.size, AMBER);
  for (const e of [-1, 1]) {
    for (const [y, to] of [
      [1.8, 37],
      [3, 32],
      [4.2, 27],
    ] as const) {
      t.run([e * 22.5, HEADING.y + y, 0], [e * to, HEADING.y + y, 0], 0.1, AMBER);
    }
  }
  const ring = Array.from({ length: 33 }, (_, i): P3 => {
    const a = (i / 32) * Math.PI * 2;
    return [Math.sin(a) * MARK, RAIL + Math.cos(a) * MARK, 0.1];
  });
  t.add(pipe(ring, 0.16, 64, false, 6), AMBER);
  return t.done();
}

/** What turns: a frame round every pane, and the lit line of the thread with its months and years. */
export function threadNeon(
  roles: number,
  scale: Scale | null,
  from: number,
  to: number,
): BufferGeometry {
  const t = new Tubes(PANE.r);
  const w = PANE.w / 2;
  const cut = 2.2;
  for (let i = 0; i < roles; i++) {
    const x = across(i);
    const y0 = PANE.y - THREAD.fall * i - PANE.h / 2;
    const y1 = y0 + PANE.h;
    const path: P3[] = [
      [x - w + cut, y0, 0.25],
      [x + w, y0, 0.25],
      [x + w, y1 - cut, 0.25],
      [x + w - cut, y1, 0.25],
      [x - w, y1, 0.25],
      [x - w, y0 + cut, 0.25],
    ];
    path.forEach((a, j) => t.run(a, path[(j + 1) % path.length]!, 0.15, hueOf(i), 7));
  }
  const line = (a: number, b: number, h: P3, r: number): void =>
    t.run([across(a), railAt(a), 0.2], [across(b), railAt(b), 0.2], r, h);
  if (!scale) {
    line(from, to, AMBER, 0.2);
    return t.done();
  }
  // each role's own months in its colour, and what lies between and beyond only glimmers
  let s = from;
  scale.stretches.forEach((m, i) => {
    const a = Math.max(s, scale.at(m.to));
    const b = Math.min(to, scale.at(m.from));
    if (a > s + 0.01) line(s, a, dim(AMBER, 0.22), 0.1);
    line(a, b, hueOf(i), 0.24);
    s = b;
  });
  if (to > s) line(s, to, dim(AMBER, 0.22), 0.1);
  for (const { at, year } of scale.ticks) {
    const x = across(at);
    const y = railAt(at);
    t.run([x, y + 0.9, 0.2], [x, y + (year ? 2.9 : 1.9), 0.2], year ? 0.14 : 0.09, AMBER);
    if (year) {
      // the number stands before its line, where the rail is higher, and so clear of the ring and its arm
      const text = String(year);
      t.run([x, y - 0.9, 0.2], [x, y - 5.4, 0.2], 0.14, AMBER);
      t.words(text, x - 1.2 - lineWidth(text, YEAR) / 2, y - 5.4, YEAR, AMBER);
    }
  }
  return t.done();
}
