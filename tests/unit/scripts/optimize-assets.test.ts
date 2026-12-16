import { describe, expect, it } from 'vitest';
import {
  BUDGET_BYTES,
  checkAssets,
  imageSize,
  isCompressedGltf,
  isPowerOfTwo,
} from '../../../scripts/optimize-assets.ts';

const png = (w: number, h: number) => {
  const b = new Uint8Array(24);
  b.set([0x89, 0x50, 0x4e, 0x47]);
  const v = new DataView(b.buffer);
  v.setUint32(16, w);
  v.setUint32(20, h);
  return b;
};

describe('optimize-assets', () => {
  it('reads PNG sizes and checks power-of-two', () => {
    expect(imageSize(png(512, 256))).toEqual({ w: 512, h: 256 });
    expect(isPowerOfTwo(512)).toBe(true);
    expect(isPowerOfTwo(300)).toBe(false);
    expect(isPowerOfTwo(0)).toBe(false);
  });

  it('spots compressed glTF', () => {
    const enc = new TextEncoder();
    expect(isCompressedGltf(enc.encode('{"extensionsUsed":["EXT_meshopt_compression"]}'))).toBe(
      true,
    );
    expect(isCompressedGltf(enc.encode('{"asset":{"version":"2.0"}}'))).toBe(false);
  });

  it('the shipped assets are within budget', () => {
    const { problems, total } = checkAssets();
    expect(problems).toEqual([]);
    expect(total).toBeLessThanOrEqual(BUDGET_BYTES.high);
  });
});
