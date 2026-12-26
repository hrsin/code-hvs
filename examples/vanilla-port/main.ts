/**
 * Proof for docs/PORTING.md: `src/core` mounted by plain Vite + TypeScript, with no Astro and no
 * React. The content, tokens and component CSS are shared as they are, behaviors attach from the
 * same `data-behavior` contract, and the city runs through the API the site's React app uses.
 */
import '../../src/design/generated/tokens.css';
import '../../src/ui/components/button.css';
import '../../src/ui/components/button-states.css';
import './port.css';
import { destroyBehaviors, initBehaviors, registerDefaultBehaviors } from '@core/behaviors';
import { readBrowserOverride, readSignals } from '@core/city/deviceSignals';
import { resolveTier } from '@core/city/quality';
import { addCityContent } from './content';

document.documentElement.classList.replace('no-js', 'js');

registerDefaultBehaviors();
initBehaviors();

const root = document.querySelector<HTMLElement>('[data-scene-root]')!;
const canvas = root.querySelector('canvas')!;
const status = document.querySelector<HTMLElement>('[data-scene-status]')!;
const say = (text: string) => (status.textContent = text);
const fallBack = (why: string) => {
  root.dataset.sceneState = 'fallback';
  say(`No 3D: ${why}`);
};

const { tier, auto } = resolveTier('auto', readBrowserOverride(), readSignals);
if (tier === 'off') fallBack('off, or not supported here');
else {
  addCityContent(); // the engine's modules read it when they load
  const { createEngine } = await import('@core/city/engine/Engine');
  const { sceneContent } = await import('@core/city/halcyon/port/content');
  const { CONTENT } = await import('@core/city/readContent');
  const { TOTAL } = await import('@core/city/engine/timeline');
  // The page's scroll is the camera's timeline: give it the length.
  const spacer = document.querySelector<HTMLElement>('[data-scene-scroll]')!;
  spacer.style.height = `${(TOTAL + 1) * 100}vh`;
  try {
    const engine = await createEngine(
      canvas,
      { tier, auto, content: sceneContent(CONTENT), spacer, base: '/halcyon/' },
      {
        progress: (p, label) => say(`${label} ${Math.round(p * 100)}%`),
        error: (e) => fallBack(e.message),
      },
    );
    root.dataset.sceneState = 'ready';
    say('The city is ready. Scroll, or press the button.');
    document
      .querySelector('.btn')!
      .addEventListener('click', () => engine.scrollToSection('projects'));
    // A port's page teardown: behaviors first, then the scene (CLAUDE.md §5: dispose everything).
    addEventListener('pagehide', () => {
      destroyBehaviors();
      engine.dispose();
    });
  } catch (e) {
    fallBack(e instanceof Error ? e.message : String(e));
  }
}
