/**
 * Browser adapter for the city's loading times (ADR-120). The stage (`ui/city/ui/Stage.tsx`)
 * tells `cityLoad` what the 3D engine reports; `analytics.ts` listens and sends, so every rule
 * about who is counted stays in one place. The rules of a load are in core/analytics/cityLoad.
 */
import type { CityReading } from '@core/analytics/cityEvent';
import { createCityLoad } from '@core/analytics/cityLoad';
import { parseRoute } from '@core/city/routes';

export const cityLoad = createCityLoad(
  () => performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
);

/** Only the home page shows the city: over the others lies a page, and it is built out of sight. */
export const showsCity = (pathname: string): boolean => parseRoute(pathname)?.page === 'home';

/** Was the page out of sight at any time until now? Browsers without that history say how it is. */
function wasHidden(): boolean {
  const nav = performance.getEntriesByType('navigation')[0] as
    (PerformanceNavigationTiming & { activationStart?: number }) | undefined;
  return (
    document.visibilityState === 'hidden' ||
    (nav?.activationStart ?? 0) > 0 || // made ready before it was opened
    performance.getEntriesByType('visibility-state').some((e) => e.name === 'hidden')
  );
}

/** Call before other `pagehide` and `visibilitychange` listeners that end the page view. */
export function watchCityLoad(report: (r: CityReading) => void): void {
  cityLoad.listen(report);
  if (wasHidden()) cityLoad.hidden();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') cityLoad.hidden();
  });
  addEventListener('pagehide', () => cityLoad.leave());
}
