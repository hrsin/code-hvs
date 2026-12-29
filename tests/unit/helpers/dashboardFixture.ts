/**
 * A realistic `Dashboard` for rendering tests (lab redesign task 8). Built by hand, not by
 * buildDashboard, so each test can flip exactly one field.
 */
import { cityFigures } from '@core/analytics/cityFigures';
import type { Dashboard } from '@core/analytics/dashboard';
import { visitGraphs } from '@core/analytics/visitSeries';

const days = Array.from({ length: 30 }, (_, i) => {
  const d = new Date(Date.UTC(2026, 10, 19 + i));
  const key = d.toISOString().slice(0, 10);
  const views = 8 + ((i * 7) % 13) + Math.round(i / 3);
  return { key, label: key, views, visits: Math.round(views / 3) };
});

export function dashboardFixture(over: Partial<Dashboard> = {}): Dashboard {
  return {
    totals: { views: 412, visits: 128, emails: 3, avgVisitMs: 102_000, avgPageMs: 38_000 },
    change: { views: 0.08, visits: 0.14, emails: null },
    since: null,
    totalsFrom: null,
    series: days,
    visitGraphs: visitGraphs(
      Object.fromEntries(days.map((d) => [d.key, { ...d, emails: 0 }])),
      Date.UTC(2026, 11, 18, 12),
    ),
    visitDevices: {
      counts: { phone: 45, tablet: 6, laptop: 50, large: 25, computer: 2 },
      total: 128,
      since: null,
    },
    pages: [
      { path: '/', views: 182, avgMs: 41_000 },
      { path: '/about', views: 96, avgMs: 65_000 },
      { path: '/projects', views: 71, avgMs: 22_000 },
      { path: '/contact', views: 38, avgMs: null },
      { path: '/privacy', views: 4, avgMs: 9_000 },
      { path: '/projects/test-rig', views: 0, avgMs: null },
    ],
    retention: {
      rate: 0.22,
      weeks: [
        { label: 'Week of 2 Nov', rate: 0.25, total: 8 },
        { label: 'Week of 9 Nov', rate: 0.2, total: 10 },
        { label: 'Week of 16 Nov', rate: 0, total: 0 },
        { label: 'Week of 23 Nov', rate: 0.3, total: 10 },
      ],
    },
    top: {
      projects: [
        ['six-layer-ecu', 24],
        ['telemetry', 11],
      ],
      refs: [
        ['github.com', 30],
        ['linkedin.com', 12],
      ],
      countries: [
        ['IN', 74],
        ['DE', 21],
        ['US', 18],
      ],
      continents: [
        ['AS', 80],
        ['EU', 30],
      ],
      devices: [
        ['desktop', 90],
        ['phone', 38],
      ],
    },
    vitals: {
      lcp: {
        regions: [
          { region: 'AS', split: [30, 8, 2] },
          { region: 'EU', split: [20, 1, 0] },
        ],
        pages: [
          { path: '/', split: [25, 5, 1] },
          { path: '/about', split: [12, 2, 1] },
        ],
      },
      inp: {
        regions: [{ region: 'AS', split: [18, 2, 1] }],
        pages: [{ path: '/', split: [18, 2, 1] }],
      },
      cls: { regions: [], pages: [] },
    },
    noLcp: 6,
    heatmapPages: ['/', '/about'],
    clicks: { '/|desktop': { '3,4': 2 }, '/about|phone': { '1,1': 1 } },
    dropped: 0,
    empty: false,
    conversions: {
      messages: 3,
      resume: 9,
      email: 4,
      linkedin: 7,
      github: 5,
      demo: 2,
      repo: 6,
      out: 1,
      contacts: 16,
      rate: 0.125,
    },
    sources: {
      channels: [
        ['linkedin', 52],
        ['direct', 40],
        ['github', 21],
        ['search', 15],
      ],
      campaigns: [['resume', 9]],
      visits: 128,
    },
    landings: [
      ['/', 70],
      ['/projects/six-layer-ecu', 30],
    ],
    engagement: { rate: 0.62, pagesPerVisit: 3.2 },
    scroll: [{ path: '/projects/six-layer-ecu', readings: 20, reached: [0.9, 0.7, 0.4, 0.25] }],
    errors: { notFound: [['/old-link', 4]], js: [], total: 4 },
    city: cityFigures({}, {}),
    ...over,
  };
}
