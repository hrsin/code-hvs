import { useCallback, useSyncExternalStore } from 'react';
import { sceneContent } from '@core/city/halcyon/port/content';
import { CONTENT } from '@core/city/readContent';
import { useEngine } from './scene';

const GROUPS = sceneContent(CONTENT).skills.map((g) => g.name);
const never = () => () => {};

/** Lights one category of the skills on the city's tree, or all of them. A click on a sign there does the same. */
export function SkillPicks() {
  const skills = useEngine()?.skills;
  const listen = useCallback((l: () => void) => (skills ? skills.listen(l) : never()), [skills]);
  const chosen = useSyncExternalStore(listen, () => skills?.chosen ?? -1);
  if (!skills) return null;
  return (
    <div className="picks" role="group" aria-label="Show skills" data-ui>
      {['All', ...GROUPS].map((name, i) => (
        <button
          key={name}
          type="button"
          className={`picks__key ${chosen === i - 1 ? 'is-on' : ''}`}
          aria-pressed={chosen === i - 1}
          onClick={() => skills.show(i ? i - 1 : null)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
