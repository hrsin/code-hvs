import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { readBrowserOverride, readSignals } from '@core/city/deviceSignals';
import { resolveTier } from '@core/city/quality';
import { filmAsked, staysStill } from '@core/city/film/choose';
import { sceneContent } from '@core/city/halcyon/port/content';
import { CONTENT } from '@core/city/readContent';
import { localStore, readSensors } from '@core/city/sensors';
import { parseRoute } from '@core/city/routes';
import { App } from './App';
import { FILMS } from './films';
import { served } from './type/effects';
import { loadPage } from './ui/lazyPages';
import { kept } from './ui/pages';
import { currentMood, readDefault } from './ui/theme';

/**
 * Starts the city in `root`, in place of the mist the server sent. `plain` is what the server adds for a reader the app
 * does not reach (PlainPage, PlainLinks): it goes once the app has taken over, and stays if the app never does.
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
  await painted();
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  const { tier, auto, unsupported } = resolveTier('auto', readBrowserOverride(), readSignals);
  const film = FILMS.length > 0 && filmAsked(location.search);
  // no 3D here, and nobody chose that: the film needs none
  const filmOnly = film && tier === 'off' && (auto || unsupported);
  const { dataset } = document.documentElement;
  const arrive = 'arrive' in dataset;
  if (arrive) dataset.came = ''; // before the words ask (type/effects.ts)
  const first = document.getElementById('first');
  served.now = !!first;
  const read = first?.querySelector('.about')?.scrollTop;
  if (read && route && route.page !== 'home' && route.page !== 'project') kept[route.page] = read;
  const app = (
    <App
      quality={
        (tier === 'off' && !filmOnly) || (film && (auto || filmOnly) && staysStill(readSignals()))
          ? null
          : {
              filmOnly,
              tier: tier === 'off' ? 'low' : tier,
              auto,
              mood: currentMood,
              content: sceneContent(CONTENT),
              base: '/halcyon/',
              found: readSensors(localStore()),
            }
      }
      arrive={arrive}
    />
  );
  const at = first ? place(first) : -1; // before the app's own page takes the focus
  plain?.remove(); // first: the app measures the page to find its sections
  flushSync(() => createRoot(root).render(app));
  if (first) handOver(root, first, at);
}

const frame = (): Promise<unknown> => new Promise((done) => requestAnimationFrame(done));

/**
 * Once what the server sent has been on screen, in its own lettering: starting the app keeps the browser busy, and would
 * keep it from showing. It waits no longer than a blink: a face may be slow, and a tab in the background paints nothing.
 */
const painted = (): Promise<unknown> =>
  Promise.race([
    (async () => {
      await frame(); // only a page that has been laid out has asked for its faces
      await frame();
      await document.fonts.ready;
      await frame();
      await frame();
    })(),
    new Promise((done) => setTimeout(done, 400)),
  ]);

/** What the keyboard can reach. The page made on the server and the app's own have the same, in the same order. */
const STOPS = 'a, button, input';
const place = (page: HTMLElement): number =>
  [...page.querySelectorAll(STOPS)].indexOf(document.activeElement!);

/** The page made on the server goes in the moment the app's own stands in its place: a lazy one comes a little later. */
function handOver(root: HTMLElement, first: HTMLElement, was: number): void {
  const now = place(first);
  const at = now < 0 ? was : now;
  const page = root.querySelector('.about') ?? root.querySelector('.sc-root:has(h1)');
  if (!page) {
    requestAnimationFrame(() => handOver(root, first, at));
    return;
  }
  const { pressed } = first.dataset;
  first.remove();
  served.now = false;
  if (at >= 0 || pressed) void takeUp(page, at, pressed);
}

/** The same place in the app's own page: where the keyboard was, and what was pressed. */
async function takeUp(page: Element, at: number, pressed: string | undefined): Promise<void> {
  // a page takes the focus as the last thing it does before it listens
  for (let i = 0; i < 30 && !page.contains(document.activeElement); i++) await frame();
  if (at >= 0) page.querySelectorAll<HTMLElement>(STOPS)[at]?.focus({ preventScroll: true });
  if (pressed) page.querySelectorAll<HTMLElement>('button, input')[Number(pressed)]?.click();
}
