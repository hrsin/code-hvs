/**
 * The dashboard's cells (ADR-079, ADR-080): which widget, its default place and width, and its
 * props, per side. Kept apart from AnalyticsDashboard so each file stays small.
 */
import Pages from '../Pages.astro';
import Ranked from '../Ranked.astro';
import Retention from '../Retention.astro';
import Speed from '../Speed.astro';
import CityLoad from './CityLoad.astro';
import Clicks from './Clicks.astro';
import Conversions from './Conversions.astro';
import Devices from './Devices.astro';
import Engagement from './Engagement.astro';
import Insight from './Insight.astro';
import Landings from './Landings.astro';
import Problems from './Problems.astro';
import ScrollDepth from './ScrollDepth.astro';
import Sources from './Sources.astro';
import Traffic from './Traffic.astro';
import VitalsGauge from './VitalsGauge.astro';
import { countryName } from '@core/analytics/display';
import { insights } from '@core/analytics/insights';
import type { Dashboard, Range } from '@core/analytics/dashboard';
import type { PageOrder, View } from '../query';
import type { Cell } from './Panel.astro';

export function dashboardCells(
  d: Dashboard,
  range: Range,
  order: PageOrder,
  view: View,
): { audience: Cell[]; health: Cell[] } {
  // Default places: Conversions and Sources share a row, the four small cards share the next.
  const audience: Cell[] = [
    {
      id: 'traffic',
      label: 'Visits',
      span: 8,
      md: 6,
      Comp: Traffic,
      props: { dashboard: d, range },
    },
    {
      id: 'insight',
      label: 'What stands out',
      span: 4,
      md: 6,
      Comp: Insight,
      props: { notes: insights(d) },
    },
    {
      id: 'conversions',
      label: 'Conversions',
      span: 6,
      md: 3,
      Comp: Conversions,
      props: { conversions: d.conversions, visits: d.totals.visits },
    },
    {
      id: 'sources',
      label: 'Where visits come from',
      span: 6,
      md: 3,
      Comp: Sources,
      props: { sources: d.sources },
    },
    {
      id: 'engagement',
      label: 'Engagement',
      span: 3,
      md: 3,
      Comp: Engagement,
      props: { rate: d.engagement.rate, avgPageMs: d.totals.avgPageMs },
    },
    {
      id: 'devices',
      label: 'Devices',
      span: 3,
      md: 3,
      Comp: Devices,
      props: { devices: d.visitDevices, visits: d.totals.visits },
    },
    {
      id: 'landings',
      label: 'Where visits start',
      span: 3,
      md: 3,
      Comp: Landings,
      props: { landings: d.landings, visits: d.totals.visits },
    },
    {
      id: 'countries',
      label: 'Countries',
      span: 3,
      md: 3,
      Comp: Ranked,
      props: {
        title: 'Countries',
        rows: d.top.countries.slice(0, 6),
        name: countryName,
        unit: 'page views',
        empty: 'No countries yet in this range.',
      },
    },
  ];
  const health: Cell[] = [
    {
      id: 'vitals',
      label: 'Site health',
      span: 5,
      md: 6,
      Comp: VitalsGauge,
      props: { vitals: d.vitals },
    },
    {
      id: 'problems',
      label: 'Problems',
      span: 4,
      md: 3,
      Comp: Problems,
      props: { errors: d.errors },
    },
    {
      id: 'retention',
      label: 'Come back',
      span: 3,
      md: 3,
      Comp: Retention,
      props: { weeks: d.retention.weeks },
    },
    {
      id: 'scroll',
      label: 'How far people read',
      span: 6,
      md: 6,
      Comp: ScrollDepth,
      props: { rows: d.scroll },
    },
    {
      id: 'projects',
      label: 'Projects',
      span: 6,
      md: 6,
      Comp: Ranked,
      props: {
        title: 'Projects',
        rows: d.top.projects,
        unit: 'views',
        empty: 'No project views yet in this range.',
      },
    },
    {
      id: 'pages',
      label: 'Pages',
      span: 7,
      md: 6,
      anchor: 'pages',
      Comp: Pages,
      props: { pages: d.pages, range, order, since: d.since, view },
    },
    {
      id: 'refs',
      label: 'Came from',
      span: 5,
      md: 6,
      Comp: Ranked,
      props: {
        title: 'Came from',
        rows: d.top.refs,
        unit: 'page views',
        empty: 'No referring sites yet in this range.',
      },
    },
    {
      id: 'speed',
      label: 'Speed',
      span: 12,
      md: 6,
      Comp: Speed,
      props: { vitals: d.vitals, noLcp: d.noLcp, since: d.since, withYear: range === 'all' },
    },
    {
      id: 'cityload',
      label: 'What takes time to load',
      span: 12,
      md: 6,
      Comp: CityLoad,
      props: { city: d.city },
    },
    {
      id: 'clicks',
      label: 'Where clicks land',
      span: 12,
      md: 6,
      Comp: Clicks,
      props: { pages: d.heatmapPages, clicks: d.clicks },
    },
  ];
  return { audience, health };
}
