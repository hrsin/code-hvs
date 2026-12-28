/** The little of MP4 that the films of the city need: one H.264 or HEVC track, a constant frame rate, frames in order. */
import { closeSync, fstatSync, openSync, readSync, writeSync } from 'node:fs';

const u32 = (...v: number[]): Buffer => {
  const b = Buffer.alloc(4 * v.length);
  v.forEach((x, i) => b.writeUInt32BE(x >>> 0, i * 4));
  return b;
};
const u16 = (...v: number[]): Buffer => {
  const b = Buffer.alloc(2 * v.length);
  v.forEach((x, i) => b.writeUInt16BE(x, i * 2));
  return b;
};
const u64 = (v: number): number[] => [Math.floor(v / 2 ** 32), v % 2 ** 32];
const box = (type: string, ...parts: Buffer[]): Buffer => {
  const d = Buffer.concat(parts);
  return Buffer.concat([u32(d.length + 8), Buffer.from(type, 'latin1'), d]);
};
const zeros = (n: number): Buffer => Buffer.alloc(n);
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
/** How many frames share one entry of the index. */
const CHUNK = 30;

export interface Shape {
  w: number;
  h: number;
  fps: number;
}

/** Writes frames as they come, so a film never has to fit in memory. The index (moov) goes last: see `indexFirst`. */
export class Mp4 {
  readonly sizes: number[] = [];
  bytes = 0;
  private readonly keys: number[] = [];
  private readonly shape: Shape;
  private readonly fd: number;
  private readonly head = box(
    'ftyp',
    Buffer.from('isom'),
    u32(0x200),
    Buffer.from('isomiso2avc1mp41'),
  );

  constructor(path: string, shape: Shape) {
    this.shape = shape;
    this.fd = openSync(path, 'w');
    // a 64-bit mdat, whose size is filled in at the end
    writeSync(this.fd, Buffer.concat([this.head, u32(1), Buffer.from('mdat'), u32(0, 0)]));
  }

  add(frame: Buffer, key: boolean): void {
    writeSync(this.fd, frame);
    this.sizes.push(frame.length);
    this.bytes += frame.length;
    if (key) this.keys.push(this.sizes.length);
  }

  /** `description`: the decoder's header, avcC or hvcC. Colours are BT.709 in the video range. */
  end(codec: 'avc' | 'hevc', description: Buffer): void {
    writeSync(this.fd, this.index(codec, description));
    const size = u32(...u64(this.bytes + 16));
    writeSync(this.fd, size, 0, 8, this.head.length + 8);
    closeSync(this.fd);
  }

  private index(codec: 'avc' | 'hevc', description: Buffer): Buffer {
    const { w, h, fps } = this.shape;
    const n = this.sizes.length;
    const scale = fps * 1000;
    const ms = Math.round((n * 1e6) / scale);
    const offsets: number[] = [];
    let at = this.head.length + 16;
    this.sizes.forEach((s, i) => {
      if (i % CHUNK === 0) offsets.push(at);
      at += s;
    });
    const last = n % CHUNK || CHUNK;
    const runs: number[][] = [];
    if (offsets.length > 1 || last === CHUNK) runs.push([1, CHUNK, 1]);
    if (last !== CHUNK) runs.push([offsets.length, last, 1]);

    const entry = box(
      codec === 'hevc' ? 'hvc1' : 'avc1',
      ...[zeros(6), u16(1), zeros(16), u16(w, h), u32(0x480000, 0x480000, 0), u16(1), zeros(32)],
      u16(24, 0xffff),
      box(codec === 'hevc' ? 'hvcC' : 'avcC', description),
      box('colr', Buffer.from('nclx'), u16(1, 1, 1), zeros(1)),
    );
    const table = box(
      'stbl',
      box('stsd', u32(0, 1), entry),
      box('stts', u32(0, 1, n, 1000)),
      box('stss', u32(0, this.keys.length, ...this.keys)),
      box('stsc', u32(0, runs.length, ...runs.flat())),
      box('stsz', u32(0, 0, n), ...this.sizes.map((s) => u32(s))),
      box('co64', u32(0, offsets.length), ...offsets.map((o) => u32(...u64(o)))),
    );
    const media = box(
      'mdia',
      box('mdhd', u32(0, 0, 0, scale, n * 1000), u16(0x55c4, 0)),
      box('hdlr', u32(0, 0), Buffer.from('vide'), zeros(12), Buffer.from('Video\0')),
      box(
        'minf',
        box('vmhd', u32(1), zeros(8)),
        box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))),
        table,
      ),
    );
    const track = box('tkhd', u32(3, 0, 0, 1, 0, ms), zeros(16), MATRIX, u32(w * 65536, h * 65536));
    const movie = box(
      'mvhd',
      ...[u32(0, 0, 0, 1000, ms, 0x10000), u16(0x100), zeros(10), MATRIX, zeros(24), u32(2)],
    );
    return box('moov', movie, box('trak', track, media));
  }
}

/** The same film with its index at the start, so that a phone can begin before it has the end. */
export function indexFirst(film: Buffer): Buffer {
  const top = new Map<string, Buffer>();
  for (let p = 0; p < film.length;) {
    let size = film.readUInt32BE(p);
    if (size === 1) size = Number(film.readBigUInt64BE(p + 8));
    if (size < 8 || p + size > film.length) throw new Error('the film is not finished');
    top.set(film.toString('latin1', p + 4, p + 8), film.subarray(p, p + size));
    p += size;
  }
  const index = Buffer.from(top.get('moov')!);
  const table = index.indexOf('co64') + 8;
  for (let k = 0; k < index.readUInt32BE(table); k++) {
    const at = table + 4 + k * 8;
    index.writeBigUInt64BE(index.readBigUInt64BE(at) + BigInt(index.length), at);
  }
  return Buffer.concat([top.get('ftyp')!, index, top.get('mdat')!]);
}

/** A film in H.264 that `Mp4` wrote, to be read a few frames at a time. */
export class Recording {
  readonly sizes: number[];
  /** Which frames are key frames, from 0. */
  readonly keys: number[];
  readonly description: Buffer;
  private readonly fd: number;
  private readonly starts: number[];

  constructor(path: string) {
    this.fd = openSync(path, 'r');
    const end = fstatSync(this.fd).size;
    let index: Buffer | null = null;
    let start = 0;
    for (let p = 0; p < end;) {
      const h = this.read(p, 16);
      const long = h.readUInt32BE(0) === 1;
      const size = long ? Number(h.readBigUInt64BE(8)) : h.readUInt32BE(0);
      if (size < 8 || p + size > end) throw new Error(`${path} is not finished`);
      const type = h.toString('latin1', 4, 8);
      if (type === 'moov') index = this.read(p, size);
      if (type === 'mdat') start = p + (long ? 16 : 8);
      p += size;
    }
    if (!index || !start || !index.includes('avcC'))
      throw new Error(`${path} is not a recording of the city`);
    const moov = index;
    const list = (type: string, skip: number): number[] => {
      const at = moov.indexOf(type) + skip;
      return Array.from({ length: moov.readUInt32BE(at) }, (_, i) =>
        moov.readUInt32BE(at + 4 + i * 4),
      );
    };
    this.sizes = list('stsz', 12);
    this.keys = list('stss', 8).map((k) => k - 1);
    const av = moov.indexOf('avcC');
    this.description = moov.subarray(av + 4, av - 4 + moov.readUInt32BE(av - 4));
    this.starts = [start];
    this.sizes.forEach((s, i) => this.starts.push(this.starts[i]! + s));
  }

  /** The frames `from` up to `to`, one after another. */
  frames(from: number, to: number): Buffer {
    return this.read(this.starts[from]!, this.starts[to]! - this.starts[from]!);
  }

  close(): void {
    closeSync(this.fd);
  }

  private read(at: number, n: number): Buffer {
    const b = Buffer.alloc(n);
    readSync(this.fd, b, 0, n, at);
    return b;
  }
}
