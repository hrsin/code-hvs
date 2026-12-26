// @vitest-environment node
// Astro's container renders .astro components only outside jsdom.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import DotBar from '@ui/lab/kit/DotBar.astro';
import DotField from '@ui/lab/kit/DotField.astro';
import DotLine from '@ui/lab/kit/DotLine.astro';
import FigureCard from '@ui/lab/kit/FigureCard.astro';
import LabCard from '@ui/lab/kit/LabCard.astro';
import PillGroup from '@ui/lab/kit/PillGroup.astro';

const count = (html: string, re: RegExp) => html.match(re)?.length ?? 0;
const LIT = /data-dot="lit"/g;

describe('lab kit', () => {
  it('DotField: one column per value, lit up to its share of the max', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(DotField, {
      props: { values: [0, 5, 10], rows: 2 },
    });
    expect(count(html, /<circle/g)).toBe(6);
    expect(count(html, LIT)).toBe(3);
    // The max column (the third) is fully lit: both of its dots.
    expect(count(html, /data-col="2"[^>]*data-dot="lit"/g)).toBe(2);
    expect(html).not.toContain('preserveAspectRatio="none"');
  });

  it('DotField with no data lights nothing and draws no NaN', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(DotField, { props: { values: [0, 0] } });
    expect(count(html, LIT)).toBe(0);
    expect(html).not.toContain('NaN');
  });

  it('DotBar lights its share of the dots', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(DotBar, {
      props: { value: 1, max: 4, dots: 8 },
    });
    expect(count(html, /<circle/g)).toBe(8);
    expect(count(html, LIT)).toBe(2);
  });

  it('DotLine: one path over a dot grid, and a table row per point', async () => {
    const container = await AstroContainer.create();
    const points = [
      { label: '16 Dec', value: 3 },
      { label: '17 Dec', value: 7 },
      { label: '18 Dec', value: 5 },
    ];
    const html = await container.renderToString(DotLine, {
      props: { points, title: 'Page views per day' },
    });
    expect(count(html, /<svg/g)).toBe(1);
    expect(count(html, /<path/g)).toBe(1);
    expect(count(html, /<tbody[^>]*>[\s\S]*<\/tbody>/g)).toBe(1);
    const body = html.match(/<tbody[^>]*>([\s\S]*)<\/tbody>/)?.[1] ?? '';
    expect(count(body, /<tr/g)).toBe(3);
    expect(html).toContain('17 Dec');
    expect(html).toContain('Page views per day');
    expect(html).not.toContain('NaN');
  });

  it('DotLine breaks the line at a missing value and never draws it as 0', async () => {
    const container = await AstroContainer.create();
    const points = [
      { label: 'Mon', value: 4 },
      { label: 'Tue', value: null },
      { label: 'Wed', value: 6 },
      { label: 'Thu', value: 2 },
    ];
    const html = await container.renderToString(DotLine, {
      props: { points, title: 'Visits', column: 'Week' },
    });
    expect(count(html, /<path/g)).toBe(1);
    const d = html.match(/<path[^>]*\sd="([^"]*)"/)?.[1] ?? '';
    // Two runs: Mon alone, then Wed–Thu; nothing at Tue's x.
    expect(count(d, /M/g)).toBe(2);
    expect(d).not.toContain('303.3');
    expect(html).toMatch(/<th[^>]*>\s*Tue\s*<\/th>\s*<td[^>]*>\s*–\s*<\/td>/);
    expect(html).toMatch(/<th[^>]*scope="col"[^>]*>\s*Week\s*</);
    // The live region is always in the page (never hidden); the tip is visual only.
    expect(html).toMatch(/<p[^>]*aria-live="polite"[^>]*data-dotline-live/);
    expect(html).not.toMatch(/aria-live[^>]*data-dotline-tip|data-dotline-tip[^>]*aria-live/);
    expect(html).not.toContain('NaN');
  });

  it('DotLine labels its points under the line, and dashes the way to an unfinished one', async () => {
    const container = await AstroContainer.create();
    const points = [
      { label: 'Oct 2026', short: 'Oct', value: null },
      { label: 'Nov 2026', short: 'Nov', value: 6 },
      { label: 'Dec 2026, so far', short: 'Dec', value: 2, partial: true },
    ];
    const html = await container.renderToString(DotLine, { props: { points, title: 'Visits' } });
    expect(html).toMatch(/<path class="line"[^>]*d="M450 10 h0"/); // November, in its own column
    expect(html).toMatch(/<path class="line line--open"[^>]*d="M450 10 L750 /);
    const ticks = html.match(/<ol class="ticks"[^>]*aria-hidden="true"[\s\S]*?<\/ol>/)?.[0] ?? '';
    expect(count(ticks, /<li/g)).toBe(3);
    expect(ticks).toContain('–');
    expect(count(ticks, /so far/g)).toBe(1);
    expect(html).not.toContain('NaN');
  });

  it('DotLine names its first column "Period" unless told', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(DotLine, {
      props: { points: [{ label: 'a', value: 1 }], title: 'T' },
    });
    expect(html).toMatch(/<th[^>]*scope="col"[^>]*>\s*Period\s*</);
  });

  it('FigureCard shows a missing value and the note that explains it', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(FigureCard, {
      props: { label: 'Visits', value: '–', note: 'No visits yet' },
    });
    expect(html).toContain('Visits');
    expect(html).toContain('–');
    expect(html).toContain('No visits yet');
    // Its label is not a heading, so a FigureCard inside a titled LabCard nests no h2.
    expect(html).not.toMatch(/<h\d/);
  });

  it('LabCard renders its title, actions and body', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(LabCard, {
      props: { title: 'Pages' },
      slots: { default: 'Body text', actions: '<a href="#x">Order</a>' },
    });
    expect(html).toMatch(/<h2[^>]*>\s*Pages\s*<\/h2>/);
    expect(html).toContain('Body text');
    expect(html).toContain('href="#x"');
  });

  it('PillGroup marks the current link', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(PillGroup, {
      props: {
        label: 'Time range',
        items: [
          { label: '7 days', href: '?range=7d', current: false },
          { label: '30 days', href: '?range=30d', current: true },
        ],
      },
    });
    expect(html).toContain('aria-label="Time range"');
    expect(count(html, /aria-current="true"/g)).toBe(1);
    expect(html).toMatch(/href="\?range=30d"[^>]*aria-current="true"/);
  });
});
