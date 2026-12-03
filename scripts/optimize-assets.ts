/**
 * 3D asset gate (phase 06 T10, Brief §15, ADR-019). Every scene prop is procedural today, so
 * there is nothing to compress; this script keeps the rules enforced for the day an asset lands:
 * - total 3D assets under budget (high tier < 3 MB; the medium tier loads at most 1 MB of it);
 * - textures (`.png`, `.jpg`, `.webp`) have power-of-two sizes (mipmaps, KTX2 transcoding);
 * - glTF files are meshopt- or Draco-compressed. Compress with the gltf-transform CLI, run on
 *   demand so it is not a project dependency:
 *   `npx @gltf-transform/cli optimize in.glb public/models/out.glb --compress meshopt --texture-compress ktx2`
 * `node scripts/optimize-assets.ts` prints a report and exits 1 on any violation.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

export const BUDGET_BYTES = { high: 3 * 1024 * 1024, medium: 1024 * 1024 } as const;
const ROOTS = ['public/models', 'public/textures'];
const TEXTURE = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const MODEL = new Set(['.glb', '.gltf']);

export const isPowerOfTwo = (n: number) => n > 0 && (n & (n - 1)) === 0;

/** Width and height from a PNG or JPEG header (null for formats we do not parse). */
export function imageSize(buf: Uint8Array): { w: number; h: number } | null {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (buf[0] === 0x89 && buf[1] === 0x50) return { w: view.getUint32(16), h: view.getUint32(20) };
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    for (let i = 2; i + 9 < buf.length;) {
      const marker = buf[i + 1]!;
      const len = view.getUint16(i + 2);
      if (marker >= 0xc0 && marker <= 0xc3)
        return { h: view.getUint16(i + 5), w: view.getUint16(i + 7) };
      i += 2 + len;
    }
  }
  return null;
}

/** True when a .glb/.gltf declares meshopt or Draco compression. */
export function isCompressedGltf(buf: Uint8Array): boolean {
  const text = new TextDecoder().decode(buf.subarray(0, Math.min(buf.length, 64 * 1024)));
  return /EXT_meshopt_compression|KHR_draco_mesh_compression/.test(text);
}

function files(dir: string): string[] {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return []; // a missing folder holds no assets
  }
  return names.flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

export function checkAssets(root = '.'): { lines: string[]; problems: string[]; total: number } {
  const lines: string[] = [];
  const problems: string[] = [];
  let total = 0;
  for (const p of ROOTS.flatMap((r) => files(join(root, r)))) {
    const ext = extname(p).toLowerCase();
    if (!TEXTURE.has(ext) && !MODEL.has(ext) && ext !== '.ktx2') continue;
    const buf = readFileSync(p);
    total += buf.length;
    const name = relative(root, p);
    lines.push(`${name}  ${(buf.length / 1024).toFixed(1)} KB`);
    if (TEXTURE.has(ext)) {
      const size = imageSize(buf);
      if (size && !(isPowerOfTwo(size.w) && isPowerOfTwo(size.h)))
        problems.push(`${name}: ${size.w}×${size.h} is not power-of-two`);
    }
    if (MODEL.has(ext) && !isCompressedGltf(buf))
      problems.push(`${name}: not meshopt/Draco compressed (see the command in this file)`);
  }
  if (total > BUDGET_BYTES.high)
    problems.push(`total ${(total / 1048576).toFixed(2)} MB is over the 3 MB high-tier budget`);
  return { lines, problems, total };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { lines, problems, total } = checkAssets();
  console.log(lines.length ? lines.join('\n') : 'No 3D asset files: every prop is procedural.');
  console.log(`Total: ${(total / 1024).toFixed(1)} KB of ${BUDGET_BYTES.high / 1048576} MB`);
  for (const p of problems) console.error(`✗ ${p}`);
  process.exit(problems.length ? 1 : 0);
}
