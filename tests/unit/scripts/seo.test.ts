import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { hiddenProjectSlugs } from '../../../scripts/seo';

const dir = mkdtempSync(join(tmpdir(), 'hvs-seo-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const md = (name: string, fm: string) => writeFileSync(join(dir, name), `---\n${fm}\n---\n\nBody`);

describe('hiddenProjectSlugs', () => {
  it('lists unlisted and lab projects, by slug (or file name)', () => {
    md('a.md', 'title: A\nslug: a\nvisibility: public');
    md('b.md', 'title: B\nslug: bee\nvisibility: unlisted');
    md('c.md', 'title: C\nvisibility: lab');
    md('d.md', 'title: D\nslug: d');
    expect([...hiddenProjectSlugs(dir)].sort()).toEqual(['bee', 'c']);
  });

  it('finds the lab sample in the real content', () => {
    expect(hiddenProjectSlugs().has('lab-sample')).toBe(true);
  });
});
