import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decoderPaths } from '../../../scripts/copy-decoders';

describe('self-hosted decoders', () => {
  it('public/decoders matches the installed three version (run `npm run decoders` if not)', () => {
    for (const { from, to } of decoderPaths()) {
      expect(readFileSync(to).equals(readFileSync(from)), to).toBe(true);
    }
  });
});
