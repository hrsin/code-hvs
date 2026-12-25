import { createRoot } from 'react-dom/client';
import { readBrowserOverride, readSignals } from '@core/city/deviceSignals';
import { resolveTier } from '@core/city/quality';
import { sceneContent } from '@core/city/halcyon/port/content';
import { CONTENT } from '@core/city/readContent';
import { localStore, readSensors } from '@core/city/sensors';
import { parseRoute } from '@core/city/routes';
import { App } from './App';
import { loadPage } from './ui/lazyPages';
import { currentMood, readDefault } from './ui/theme';

/**
 * Starts the city in `root`, in place of the loading screen the server sent. `plain` is the same content as
 * ordinary HTML: it goes once the app has taken over, and stays if the app never does.
 * No StrictMode: its double mount would build the whole city twice in development.
 */
export async function mountCity(root: HTMLElement, plain: HTMLElement | null): Promise<void> {
  // a visitor with no choice of their own waits (briefly) for the site's default, so the city is
  // built for the right time of day (ADR-096)
  const asked = (window as Window & { siteTheme?: Promise<void> }).siteTheme;
  if (asked) {
    await asked;
    readDefault();
  }
  const route = parseRoute(location.pathname);
  // a page opened by its address is ready to show the moment the plain one goes
  if (route && route.page !== 'home' && route.page !== 'project') await loadPage(route.page);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  const { tier, auto } = resolveTier('auto', readBrowserOverride(), readSignals);
  createRoot(root).render(
    <App
      quality={
        tier === 'off'
          ? null
          : {
              tier,
              auto,
              mood: currentMood,
              content: sceneContent(CONTENT),
              base: '/halcyon/',
              arrive: 'arrive' in document.documentElement.dataset,
              found: readSensors(localStore()),
            }
      }
      early={tier !== 'high'}
    />,
  );
  plain?.remove();
}
