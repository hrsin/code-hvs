import { describe, expect, it } from 'vitest';
import { clip, ogCard, titleSize, type OgNode } from '@core/seo/ogCard';

const texts = (n: OgNode | string): string[] =>
  typeof n === 'string'
    ? [n]
    : [n.props.children ?? []].flat().flatMap((c) => texts(c as OgNode | string));

describe('ogCard', () => {
  it('clips long text on a word boundary', () => {
    expect(clip('short', 10)).toBe('short');
    const long = 'Consolidated five boards into one six-layer board, migrating everything.';
    const out = clip(long, 40);
    expect(out.length).toBeLessThanOrEqual(40);
    expect(out.endsWith('…')).toBe(true);
    expect(out).toBe('Consolidated five boards into one…');
  });

  it('steps the title size down for long titles', () => {
    expect(titleSize('Experience')).toBe(88);
    expect(titleSize('Custom 6-Layer Mixed-Signal ECU')).toBe(72);
    expect(titleSize('x'.repeat(60))).toBe(60);
  });

  it('lays out eyebrow, title, description, up to four tags, domain and name', () => {
    const card = ogCard({
      eyebrow: '// project',
      title: 'ECU',
      description: 'A board.',
      tags: ['a', 'b', 'c', 'd', 'e'],
      domain: 'code-hvs.com',
      name: 'Harshvardhan Singh',
    });
    expect(texts(card)).toEqual([
      '// PROJECT',
      'ECU',
      'A board.',
      'a',
      'b',
      'c',
      'd',
      'code-hvs.com',
      'Harshvardhan Singh',
    ]);
    // Satori needs flex on every node with several children.
    const check = (n: OgNode | string) => {
      if (typeof n === 'string') return;
      const kids = [n.props.children ?? []].flat();
      if (kids.length > 1)
        expect(n.props.style?.display, JSON.stringify(n.props.style)).toBe('flex');
      kids.forEach((k) => check(k as OgNode));
    };
    check(card);
  });

  it('omits the description and tags when absent', () => {
    const card = ogCard({ eyebrow: 'e', title: 'T', domain: 'd', name: 'n' });
    expect(texts(card)).toEqual(['E', 'T', 'd', 'n']);
  });
});
