/** ADR-079: the dashboard's written notes come from fixed rules, only when figures support them. */
import { describe, expect, it } from 'vitest';
import { insights } from '@core/analytics/insights';
import { dashboardFixture } from '../../helpers/dashboardFixture';

const text = (parts: { text: string }[]) => parts.map((p) => p.text).join('');

describe('insights', () => {
  it('leads with contact signals, then the top source, then problems', () => {
    const notes = insights(dashboardFixture()).map(text);
    expect(notes).toEqual([
      '16 contact signals (messages, resume opens and email clicks): 13% of visits.',
      'Most visits came from LinkedIn (41%).',
      '4 page views hit a missing page, most often /old-link.',
    ]);
  });

  it('highlights the figures and names', () => {
    const [first] = insights(dashboardFixture());
    expect(first!.filter((p) => p.mark).map((p) => p.text)).toEqual(['16 contact signals', '13%']);
  });

  it('says nothing it cannot back up', () => {
    const d = dashboardFixture({
      conversions: { ...dashboardFixture().conversions, contacts: 0, rate: null },
      sources: { channels: [['linkedin', 3]], campaigns: [], visits: 3 },
      errors: { notFound: [], js: [], total: 0 },
      top: { ...dashboardFixture().top, projects: [], devices: [] },
      scroll: [],
      vitals: { ...dashboardFixture().vitals, lcp: { regions: [], pages: [] } },
    });
    expect(insights(d)).toEqual([]);
  });
});
