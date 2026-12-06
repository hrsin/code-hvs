/**
 * Astro adapter for the 3D scene (Brief §7). Boots once per full page load:
 * - imports the engine (`@core/scene/api`, which pulls three.js) only after first paint, so
 *   three never blocks LCP and stays out of the initial bundle, and never when the tier resolves
 *   to `off` (no WebGL2, `?quality=off`, saved preference): those visitors skip the download;
 * - mounts one canvas into the persisted SceneCanvas root (it survives every navigation);
 * - flies to the route's waypoint when a navigation starts (and again on page-load, a no-op
 *   for the same destination); under reduced motion the cut is hidden by a cross-fade;
 * - `objectClick` → Astro `navigate()`, `objectHover` → HUD tooltip + cursor target state;
 * - feeds the boot loader's scene progress; falls back to a still image when WebGL is
 *   missing, the tier is `off`, or the context is lost;
 * - `hvs:scene-highlight` (sceneHighlight behavior on cards/chips) → `scene.highlight(ids)`;
 * - on `/`, scroll drives the camera (`landingScroll.ts`): scrubbed along the landing path, or cut
 *   per section under reduced motion. `<html data-waypoint>` always names the current waypoint.
 * A framework port rewrites only this file and SceneCanvas.astro.
 */
import { isEnabled } from './flags';
import { SCENE_HIGHLIGHT_EVENT, type SceneHighlightDetail } from '@core/behaviors/sceneHighlight';
import { CURSOR_TARGET_EVENT } from '@core/cursor/cursor';
import { fadeCut, type MotionHandle } from '@core/motion/presets';
import { prefersReducedMotion } from '@core/motion/reducedMotion';
import { placeTooltip } from '@core/ui/placeTooltip';
import { showToast } from '@core/ui/toast';
import { tokens } from '@design/generated/tokens';
import { readBrowserOverride, readSignals } from '@core/scene/deviceSignals';
import { resolveTier } from '@core/scene/quality';
import { declaredWaypoint, isDetailRoute, routeToWaypoint } from '@core/scene/routes';
import type { ObjectHoverEvent, SceneData, SceneHandle, WaypointName } from '@core/scene/types';
import { navigate } from 'astro:transitions/client';
import { landingWaypoint, startLandingScroll, stopLandingScroll } from './landingScroll';
import { sceneBootProgress } from './shell';

declare global {
  interface Window {
    /** Dev builds only: the live scene handle, for console experiments. */
    __hvsScene?: SceneHandle;
  }
}

export type SceneState = 'idle' | 'loading' | 'ready' | 'fallback' | 'lost';

let booted = false;
let handle: SceneHandle | null = null;
let cut: MotionHandle | null = null;

/** For e2e and the dev console. */
export function getScene(): SceneHandle | null {
  return handle;
}

export function bootScene(root: HTMLElement): void {
  if (booted) return;
  booted = true;
  const setState = (s: SceneState) => (root.dataset.sceneState = s);
  setState('idle');

  const moveTo = (name: WaypointName) => {
    document.documentElement.dataset.waypoint = name;
    if (!handle) return;
    if (prefersReducedMotion()) {
      cut?.kill();
      cut = fadeCut(root.querySelector<HTMLElement>('[data-scene-gl]'), () => {
        void handle?.setWaypoint(name, { instant: true });
      });
    } else {
      void handle.setWaypoint(name);
    }
  };
  /** `page`: what the swapped-in page declares (only known once it is in the DOM). */
  const go = (pathname: string, page: WaypointName | null = null) => {
    // Dim before anything else: the fallback image is dimmed on detail pages too.
    root.dataset.sceneDim = String(!page && isDetailRoute(pathname));
    moveTo(page ?? waypointFor(pathname));
  };
  const startLanding = () => {
    const mode = prefersReducedMotion() ? 'cut' : 'scrub';
    startLandingScroll(document, {
      mode,
      scrub: (p) => handle?.scrubPath(p),
      onWaypoint: (name, initial) => {
        document.documentElement.dataset.waypoint = name;
        // Scrub mode moves the camera itself; the initial pose is set by go() / mount().
        if (mode === 'cut' && !initial) moveTo(name);
      },
    });
  };
  // Start flying as the navigation starts, so the camera move overlaps the page transition.
  // Leaving `/` kills the scroll binding first, so no trigger outlives its page.
  // Cards and chips ask for props to light up (sceneHighlight behavior → scene.highlight, ADR-021).
  document.addEventListener(SCENE_HIGHLIGHT_EVENT, (e) => {
    handle?.highlight((e as CustomEvent<SceneHighlightDetail>).detail.ids);
  });
  // Before the swap the URL is all there is; after it, the page may correct it (the 404).
  document.addEventListener('astro:before-preparation', (e) => {
    handle?.highlight(null);
    stopLandingScroll();
    go(e.to.pathname);
  });
  document.addEventListener('astro:page-load', () => {
    if (location.pathname === '/') startLanding();
    go(location.pathname, pageWaypoint());
  });
  root.dataset.sceneDim = String(!pageWaypoint() && isDetailRoute(location.pathname));

  // After first paint: two frames, then a macrotask.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => setTimeout(() => void mount(root, setState))),
  );
}

async function mount(root: HTMLElement, setState: (s: SceneState) => void): Promise<void> {
  // The same decision the runtime makes (it re-resolves, keeping the FPS probe for `auto`), but
  // made here first, with three-free code, so an `off` visitor never downloads the engine.
  if (resolveTier('auto', readBrowserOverride(), readSignals).tier === 'off') {
    fallback(root, setState);
    return;
  }
  setState('loading');
  let api: typeof import('@core/scene/api');
  try {
    api = await import('@core/scene/api');
  } catch {
    fallback(root, setState);
    return;
  }
  const canvas = document.createElement('canvas');
  canvas.className = 'scene-canvas__gl';
  canvas.dataset.sceneGl = '';

  handle = api.createScene(canvas, {
    data: readSceneData(root),
    reducedMotion: prefersReducedMotion(),
    waypoint: pageWaypoint() ?? waypointFor(location.pathname),
    flags: {
      gyro: isEnabled('gyro'),
      labTeaser: isEnabled('labTeaser'),
      // Dev builds can always try other themes from the console: `__hvsScene.setTheme('desertDune')`.
      sceneThemeSwitcher: isEnabled('sceneThemeSwitcher') || import.meta.env.DEV,
    },
    setCursor: (state) =>
      document.dispatchEvent(
        new CustomEvent(CURSOR_TARGET_EVENT, { detail: { active: state === 'target' } }),
      ),
  });
  if (import.meta.env.DEV) window.__hvsScene = handle;
  // `off` (chosen, or no WebGL2): the canvas is never attached.
  if (handle.getQuality() === 'off') {
    fallback(root, setState);
    return;
  }
  placeAboveBackdrop(root, canvas);

  handle.on('progress', ({ value }) => sceneBootProgress.set(value));
  handle.on('ready', () => {
    sceneBootProgress.complete();
    setState('ready');
  });
  handle.on('error', (e) => {
    if (e.code === 'asset') return; // a missing prop is not worth losing the scene
    fallback(root, setState);
  });
  // The tier drives CSS too (the detail-page blur is medium/high only).
  root.dataset.sceneTier = handle.getQuality();
  handle.on('tier', ({ tier }) => {
    root.dataset.sceneTier = tier;
    if (tier === 'off') fallback(root, setState);
  });
  handle.on('contextLost', () => {
    showFallbackImage(root);
    setState('lost');
  });
  handle.on('contextRestored', () => setState('ready'));
  handle.on('objectClick', ({ route, label }) => {
    // Objects without a route (the singularity while the lab is dark) answer with a toast.
    if (!route) showToast(label, { tone: 'info' });
    else if (route !== location.pathname) void navigate(route);
  });
  // The tooltip is re-rendered with each page, so look it up per event.
  handle.on('objectHover', (e) =>
    positionTooltip(document.querySelector<HTMLElement>('[data-scene-tooltip]'), e),
  );
}

const pageWaypoint = () => declaredWaypoint(document.getElementById('main')?.dataset.pageWaypoint);

/** The route's waypoint; on `/` the one the scroll position asks for. */
function waypointFor(pathname: string): WaypointName {
  return (pathname === '/' && landingWaypoint()) || routeToWaypoint(pathname);
}

/** Build-time content (SceneCanvas.astro); an empty scene beats a crash if it is missing. */
function readSceneData(root: HTMLElement): SceneData {
  try {
    const raw = root.querySelector('[data-scene-data]')?.textContent;
    if (raw) return JSON.parse(raw) as SceneData;
  } catch {
    // fall through
  }
  return { billboards: [] };
}

const remPx = (value: string) =>
  parseFloat(value) * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);

/** HUD tooltip: label at the projected hit point, flipped and clamped inside the viewport. */
function positionTooltip(el: HTMLElement | null, e: ObjectHoverEvent): void {
  if (!el) return;
  if (!e.object) {
    el.hidden = true;
    return;
  }
  if (el.textContent !== e.object.label || el.hidden) {
    el.textContent = e.object.label;
    el.hidden = false;
    const r = el.getBoundingClientRect(); // measured once per label, not per frame
    el.dataset.w = String(r.width);
    el.dataset.h = String(r.height);
  }
  const root = document.documentElement;
  const { x, y } = placeTooltip(
    e,
    { w: Number(el.dataset.w), h: Number(el.dataset.h) },
    { w: root.clientWidth, h: root.clientHeight },
    remPx(tokens.space['3']),
    remPx(tokens.space['2']),
  );
  el.style.translate = `${x}px ${y}px`;
}

/** Layers stack by DOM order: backdrop, then fallback image / canvas, then the note. */
function placeAboveBackdrop(root: HTMLElement, el: HTMLElement): void {
  const backdrop = root.querySelector('[data-scene-backdrop]');
  if (backdrop) backdrop.after(el);
  else root.prepend(el);
}

function showFallbackImage(root: HTMLElement): void {
  if (root.querySelector('[data-scene-fallback]')) return;
  const img = document.createElement('img');
  img.className = 'scene-canvas__fallback';
  img.dataset.sceneFallback = '';
  img.src = '/scene-fallback.avif';
  img.alt = '';
  img.decoding = 'async';
  placeAboveBackdrop(root, img);
}

function fallback(root: HTMLElement, setState: (s: SceneState) => void): void {
  sceneBootProgress.complete();
  showFallbackImage(root);
  setState('fallback');
  root.querySelector('[data-scene-gl]')?.remove();
  handle?.dispose();
  handle = null;
}
