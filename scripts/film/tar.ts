/** The little of tar that the film's clips need: plain files with short names, one after another. */
const BLOCK = 512;
const pad = (n: number): number => (BLOCK - (n % BLOCK)) % BLOCK;

/** Always the same bytes for the same files: no dates and no owners. */
export function pack(files: readonly { name: string; data: Buffer }[]): Buffer {
  const parts: Buffer[] = [];
  for (const { name, data } of files) {
    const head = Buffer.alloc(BLOCK);
    if (Buffer.byteLength(name) > 99) throw new Error(`"${name}" is too long for a name`);
    head.write(name, 0);
    head.write('0000644\0', 100);
    head.write('0000000\0', 108);
    head.write('0000000\0', 116);
    head.write(`${data.length.toString(8).padStart(11, '0')}\0`, 124);
    head.write(`${'0'.repeat(11)}\0`, 136);
    head.write('        ', 148);
    head.write('0', 156);
    head.write('ustar\x0000', 257, 'latin1');
    const sum = head.reduce((a, b) => a + b, 0);
    head.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148);
    parts.push(head, data, Buffer.alloc(pad(data.length)));
  }
  return Buffer.concat([...parts, Buffer.alloc(BLOCK * 2)]);
}

/** Only names like `stand-0.mp4` come out: nothing in an archive decides where a file is written. */
export function unpack(tar: Buffer): { name: string; data: Buffer }[] {
  const out: { name: string; data: Buffer }[] = [];
  for (let at = 0; at + BLOCK <= tar.length && tar[at];) {
    const text = (from: number, to: number): string =>
      tar.toString('latin1', at + from, at + to).split('\0')[0]!;
    const name = text(0, 100);
    const size = parseInt(text(124, 136), 8);
    if (!/^[a-z]+-\d+\.mp4$/.test(name) || !(size >= 0))
      throw new Error(`unexpected file "${name}"`);
    at += BLOCK;
    out.push({ name, data: tar.subarray(at, at + size) });
    at += size + pad(size);
  }
  return out;
}
