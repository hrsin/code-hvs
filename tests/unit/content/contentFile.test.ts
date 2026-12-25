// The content file as the owner edits it: it is valid, and a mistake says where it is.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseContentFile } from '@core/content/contentFile';
import { assertContent, contentProblems } from '@core/content/validateContent';
import { CONTENT_FILE, contentPlugin } from '../../../scripts/content';

const text = readFileSync(CONTENT_FILE, 'utf8');
/** The real file with one edit, and the line the edit is on. */
function edited(from: string, to: string) {
  const at = text.indexOf(from);
  expect(at, from).toBeGreaterThan(-1);
  const line = text.slice(0, at).split('\n').length;
  return { line, text: text.slice(0, at) + to + text.slice(at + from.length) };
}
const problems = (t: string) => contentProblems(parseContentFile(t));

describe('content.yaml', () => {
  it('has no problems', () => {
    expect(problems(text)).toEqual([]);
    expect(() => assertContent(parseContentFile(text))).not.toThrow();
  });

  it('says on which line a value is wrong, also in lists the schemas wrap', () => {
    const accent = edited("accent: '#7fb2ff'", 'accent: blue');
    expect(problems(accent.text)).toEqual([
      `line ${accent.line}, projects > #1 > card > accent: must be #rrggbb in lower case`,
    ]);
    const link = edited('url: https://github.com/hrsin', 'url: github');
    expect(problems(link.text)[0]).toContain(`line ${link.line}, socials > #1 > url`);
  });

  it('points at the entry when a field is missing', () => {
    const [problem] = problems(edited('    slug: orion-website\n', '').text);
    expect(problem).toMatch(/^line \d+, projects > #5 > slug/);
  });

  it('refuses two projects with one address', () => {
    const [problem] = problems(edited('slug: orion-website', 'slug: six-layer-ecu').text);
    expect(problem).toContain('"six-layer-ecu" is used twice');
  });

  it('explains text that is not YAML, a lost part and a part that slipped out', () => {
    expect(() =>
      parseContentFile(edited('  location: Mumbai, India', '  location: a: b').text),
    ).toThrow(/can't be read: .*line \d+/s);
    expect(() => parseContentFile(edited('\nflags:', '\nflag:').text)).toThrow(
      /"flag" is not a part/,
    );
    expect(() => parseContentFile('profile: {}')).toThrow(/has no "socials"/);
  });
});

describe('contentPlugin', () => {
  const load = (query: string) =>
    contentPlugin().load.call({ addWatchFile: () => {} }, CONTENT_FILE + query);

  it('gives only the part that was asked for', () => {
    const { code } = load('?part=flags')!;
    expect(code).toContain('labTeaser');
    expect(code).not.toContain('lab-sample');
  });

  it('refuses the whole file, which would put lab projects in the bundle', () => {
    expect(() => load('')).toThrow(/one part/);
    expect(() => load('?part=nope')).toThrow(/one part/);
  });
});
