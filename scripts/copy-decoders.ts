/**
 * Self-host the 3D decoders (phase 05 T6): copies three's Draco (glTF build) and Basis/KTX2
 * transcoders into `public/decoders/`, so no CDN is contacted at runtime. Run `npm run decoders`
 * after upgrading three; `tests/unit/scripts/copy-decoders.test.ts` fails when the copies drift.
 * (Meshopt's decoder is plain JS and is bundled into the lazy scene chunk instead.)
 */
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const LIBS = 'node_modules/three/examples/jsm/libs';
export const PUBLIC_DECODERS = 'public/decoders';

/** [source under three's libs, destination under public/decoders]. */
export const DECODER_FILES: ReadonlyArray<readonly [string, string]> = [
  ['draco/gltf/draco_decoder.js', 'draco/draco_decoder.js'],
  ['draco/gltf/draco_decoder.wasm', 'draco/draco_decoder.wasm'],
  ['draco/gltf/draco_wasm_wrapper.js', 'draco/draco_wasm_wrapper.js'],
  ['basis/basis_transcoder.js', 'basis/basis_transcoder.js'],
  ['basis/basis_transcoder.wasm', 'basis/basis_transcoder.wasm'],
];

export function decoderPaths(root = '.'): Array<{ from: string; to: string }> {
  return DECODER_FILES.map(([from, to]) => ({
    from: join(root, LIBS, from),
    to: join(root, PUBLIC_DECODERS, to),
  }));
}

export function copyDecoders(root = '.'): number {
  const files = decoderPaths(root);
  for (const { from, to } of files) {
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
  }
  return files.length;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  console.log(`[decoders] ${copyDecoders()} files → ${PUBLIC_DECODERS}/`);
}
