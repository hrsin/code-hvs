/** ADR-080: the CSV export says the same as the page, safely. */
import { describe, expect, it } from 'vitest';
import { csvCell, dashboardRows, toCsv } from '@core/analytics/csv';
import { dashboardFixture } from '../../helpers/dashboardFixture';

describe('csv', () => {
  it('quotes when needed, leaves unknowns empty and defuses formulas', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell(null)).toBe('');
    expect(csvCell(Number.NaN)).toBe('');
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell(-3)).toBe('-3');
  });

  it('writes every section of the dashboard as section,item,metric,value', () => {
    const rows = dashboardRows(dashboardFixture(), { range: '30d', generatedAt: 'T' });
    const text = toCsv(rows);
    expect(text.startsWith('section,item,metric,value\r\n')).toBe(true);
    expect(text).toContain('summary,all,page_views,412');
    expect(text).toContain('conversions,resume,count,9');
    expect(text).toContain('channels,LinkedIn,visits,52');
    expect(text).toContain('pages,/contact,avg_ms,\r\n');
    expect(text).toContain('scroll_depth,/projects/six-layer-ecu,past_90,0.25');
    expect(text).toContain('errors,/old-link,missing_page,4');
    expect(text).toContain('vitals_lcp_region,AS,poor,2');
    expect(text).toContain('come_back,Week of 2 Nov,rate,0.25');
    expect(text).toContain('visits_7_days,2026-12-12,visits,');
    expect(text).toContain('visits_5_weeks,2026-12-14,visits_so_far,');
    expect(text).toContain('visits_6_months,2026-07-01,visits,\r\n'); // a gap, not 0
    expect(text).toContain('visits_by_device,laptop,visits,50');
    expect(text).toContain('meta,export,visits_by_device_from,\r\n');
    const sections = new Set(rows.map((r) => r[0]));
    for (const s of ['meta', 'series', 'landing_pages', 'countries', 'devices', 'referrers'])
      expect(sections.has(s)).toBe(true);
  });
});
