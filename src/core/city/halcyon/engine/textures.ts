import {
  CompressedArrayTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBA_ASTC_4x4_Format,
  RGBA_BPTC_Format,
  UnsignedByteType,
  type WebGPURenderer,
} from 'three/webgpu';
import { read } from 'ktx-parse';
import { ZSTDDecoder } from 'three/addons/libs/zstddec.module.js';
/**
 * Loads the layered surface scans in a format the graphics card reads as it is. three.js's own KTX2 path is no use here:
 * its Basis decoder needs `eval`, which the live site's security policy forbids, and it drops layers from ready-made files.
 */
export async function loadScans(
  r: WebGPURenderer,
  size: 256 | 512 | 1024,
  base = '/tex/',
  signal?: AbortSignal,
): Promise<CompressedArrayTexture> {
  const has = (f: string) => r.hasFeature(f);
  const kind = has('texture-compression-bc')
    ? 'bc7'
    : has('texture-compression-astc')
      ? 'astc'
      : null;
  if (!kind) throw new Error('No supported texture format');
  const [res, z] = await Promise.all([
    fetch(`${base}scans-${size}-${kind}.ktx2`, signal ? { signal } : {}),
    (async () => {
      const d = new ZSTDDecoder();
      await d.init();
      return d;
    })(),
  ]);
  if (!res.ok) throw new Error(`Surface scans: ${res.status}`);
  const k = read(new Uint8Array(await res.arrayBuffer()));
  const mips = k.levels.map((l, i) => ({
    data: z.decode(l.levelData, l.uncompressedByteLength),
    width: Math.max(1, k.pixelWidth >> i),
    height: Math.max(1, k.pixelHeight >> i),
  }));
  const t = new CompressedArrayTexture(
    mips as never,
    k.pixelWidth,
    k.pixelHeight,
    k.layerCount,
    kind === 'bc7' ? RGBA_BPTC_Format : RGBA_ASTC_4x4_Format,
    UnsignedByteType,
  );
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
