/**
 * Proof for docs/PORTING.md: `src/core` mounted by plain Vite + TypeScript, no Astro. The tokens
 * and component CSS are shared as-is. Behaviors attach from the same `data-behavior` contract,
 * and the scene runs through the same imperative API that the Astro adapter uses.
 */
import '../../src/design/generated/tokens.css';
import '../../src/ui/components/button.css';
import '../../src/ui/components/button-states.css';
import './port.css';
import { destroyBehaviors, initBehaviors, registerDefaultBehaviors } from '@core/behaviors';

document.documentElement.classList.replace('no-js', 'js');

registerDefaultBehaviors();
initBehaviors();

const root = document.querySelector<HTMLElement>('[data-scene-root]')!;
const canvas = root.querySelector('canvas')!;
const status = document.querySelector<HTMLElement>('[data-scene-status]')!;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Lazy, like the site: three.js never blocks first paint.
const { createScene } = await import('@core/scene/api');
const scene = createScene(canvas, { reducedMotion });

scene.on('progress', ({ value }) => (status.textContent = `Loading ${Math.round(value * 100)}%`));
scene.on('ready', () => {
  root.dataset.sceneState = 'ready';
  status.textContent = 'Scene ready. Click a prop, or the button.';
});
scene.on('error', ({ message }) => {
  root.dataset.sceneState = 'fallback';
  status.textContent = `Static fallback: ${message}`;
});
scene.on('objectClick', ({ route }) => {
  if (route) status.textContent = `A port would navigate to ${route}`;
});

document.querySelector('.btn')!.addEventListener('click', () => void scene.setWaypoint('projects'));

// A port's page teardown: behaviors first, then the scene (CLAUDE.md §5: dispose everything).
addEventListener('pagehide', () => {
  destroyBehaviors();
  scene.dispose();
});
