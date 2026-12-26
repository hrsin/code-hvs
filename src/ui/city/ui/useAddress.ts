import { useEffect } from 'react';
import type { EngineHandle } from '@core/city/engine/Engine';
import { SECTION_IDS, type SectionId } from '@core/city/engine/timeline';

/**
 * The address names the section the city rests at (/#skills), so it can be shared, and going to such an address goes
 * there. No history entries: "back" still leaves the page.
 */
export function useAddress(engine: EngineHandle | null, stop: number, path: string): void {
  useEffect(() => {
    if (!engine || path !== '/') return;
    const url = location.pathname + location.search + (stop ? `#${SECTION_IDS[stop]}` : '');
    if (url !== location.pathname + location.search + location.hash)
      history.replaceState(history.state, '', url);
  }, [engine, stop, path]);

  useEffect(() => {
    if (!engine) return;
    const go = () => {
      const id = location.hash.slice(1) as SectionId;
      if (location.pathname === '/' && SECTION_IDS.includes(id)) engine.scrollToSection(id);
    };
    addEventListener('hashchange', go);
    return () => removeEventListener('hashchange', go);
  }, [engine]);
}
