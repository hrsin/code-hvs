import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { staticFile } from '../../../scripts/serve-build';

describe('serve-build static resolution', () => {
  const root = mkdtempSync(join(tmpdir(), 'serve-build-'));
  mkdirSync(join(root, 'projects/ecu'), { recursive: true });
  writeFileSync(join(root, 'index.html'), '');
  writeFileSync(join(root, 'projects/index.html'), '');
  writeFileSync(join(root, 'projects/ecu/index.html'), '');
  writeFileSync(join(root, '404.html'), '');
  writeFileSync(join(root, 'robots.txt'), '');

  it('maps clean URLs to files like Vercel does', () => {
    expect(staticFile(root, '/')).toBe(join(root, 'index.html'));
    expect(staticFile(root, '/projects')).toBe(join(root, 'projects/index.html'));
    expect(staticFile(root, '/projects/ecu/')).toBe(join(root, 'projects/ecu/index.html'));
    expect(staticFile(root, '/404')).toBe(join(root, '404.html'));
    expect(staticFile(root, '/robots.txt')).toBe(join(root, 'robots.txt'));
    expect(staticFile(root, '/nope')).toBeNull();
  });

  it('never escapes the static folder', () => {
    expect(staticFile(join(root, 'projects'), '/../robots.txt')).toBeNull();
    expect(staticFile(join(root, 'projects'), '/%2e%2e/robots.txt')).toBeNull();
    expect(staticFile(root, '/%E0%A4%A')).toBeNull();
  });
});
