/**
 * Edge's HEVC encoder gives a bare stream: start codes, and the parameter sets in front of each key frame. An MP4 wants
 * lengths instead, and the parameter sets once, in its header (hvcC).
 */
const VPS = 32;
const SPS = 33;
const PPS = 34;
const DELIMITER = 35;
/** Where the byte with profile and tier stands in a parameter set. */
const TIER_AT: Readonly<Record<number, number>> = { [VPS]: 6, [SPS]: 3 };

function units(b: Buffer): Buffer[] {
  const out: Buffer[] = [];
  let start = -1;
  for (let i = 0; i + 2 < b.length; i++) {
    if (b[i] !== 0 || b[i + 1] !== 0 || b[i + 2] !== 1) continue;
    if (start >= 0) out.push(b.subarray(start, b[i - 1] === 0 ? i - 1 : i));
    start = i + 3;
    i += 2;
  }
  if (start < 0) throw new Error('no start code in the HEVC stream');
  out.push(b.subarray(start));
  return out;
}

export class Hevc {
  private readonly sets = new Map<number, Buffer>();

  /** One encoded frame, as an MP4 holds it. */
  frame(stream: Buffer): Buffer {
    const out: Buffer[] = [];
    for (const raw of units(stream)) {
      const unit = Buffer.from(raw);
      const type = (unit[0]! >> 1) & 63;
      if (type === DELIMITER) continue;
      if (type < VPS || type > PPS) {
        const size = Buffer.alloc(4);
        size.writeUInt32BE(unit.length);
        out.push(size, unit);
        continue;
      }
      const at = TIER_AT[type];
      if (at) {
        if (unit[at] !== 0x21 && unit[at] !== 0x01) throw new Error('unexpected HEVC profile');
        // The encoder says High tier, which many phones refuse; at this bitrate it is Main.
        unit[at]! &= ~0x20;
      }
      const was = this.sets.get(type);
      if (was && !was.equals(unit)) throw new Error('the HEVC parameter sets change');
      this.sets.set(type, unit);
    }
    return Buffer.concat(out);
  }

  /** The header, once a key frame has been through `frame`. */
  description(): Buffer {
    const sps = this.sets.get(SPS);
    if (!sps) throw new Error('no HEVC parameter sets');
    // without the bytes that only keep start codes apart
    const plain = [...sps].filter((v, i) => !(i > 1 && v === 3 && !sps[i - 1] && !sps[i - 2]));
    return Buffer.concat([
      Buffer.from([1, ...plain.slice(3, 15)]),
      Buffer.from([0xf0, 0, 0xfc, 0xfd, 0xf8, 0xf8, 0, 0, 0x0f, 3]),
      ...[VPS, SPS, PPS].flatMap((t) => {
        const n = this.sets.get(t)!;
        return [Buffer.from([0x80 | t, 0, 1, n.length >> 8, n.length & 255]), n];
      }),
    ]);
  }
}
