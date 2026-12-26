import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { compressed, staticFile } from '../../../scripts/serve-build';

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

describe('serve-build compression, as on Vercel', () => {
  const page = Buffer.from('<p>city</p>'.repeat(400));

  it('sends text in brotli, or gzip to who knows no brotli', () => {
    const br = compressed(page, 'text/css; charset=utf-8', 'gzip, deflate, br')!;
    expect(br.encoding).toBe('br');
    expect(brotliDecompressSync(br.body)).toEqual(page);
    const gz = compressed(page, 'text/javascript; charset=utf-8', 'gzip')!;
    expect(gz.encoding).toBe('gzip');
    expect(gunzipSync(gz.body)).toEqual(page);
  });

  it('leaves alone what is packed already, what is tiny, and who asks for none', () => {
    expect(compressed(page, 'font/woff2', 'br')).toBeNull();
    expect(compressed(page, 'image/webp', 'br')).toBeNull();
    expect(compressed(Buffer.from('hi'), 'text/html; charset=utf-8', 'br')).toBeNull();
    expect(compressed(page, 'text/html; charset=utf-8', undefined)).toBeNull();
  });
});
