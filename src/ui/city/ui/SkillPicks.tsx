import { useCallback, useSyncExternalStore } from 'react';
import { css } from '@core/city/halcyon/city/marks/billboard-plan';
import { SKILL_HUES } from '@core/city/halcyon/city/marks/skill-hues';
import { sceneContent } from '@core/city/halcyon/port/content';
import { CONTENT } from '@core/city/readContent';
import { useEngine } from './scene';
import { SignAction } from './sign/SignAction';

const GROUPS = sceneContent(CONTENT).skills.map((g) => g.name);
const never = () => () => {};

/** Lights one category of the skills on the city's tree, or all of them, each in its colour there. A click on a sign
 * of the tree does the same. */
export function SkillPicks() {
  const engine = useEngine();
  const skills = engine?.film ? undefined : engine?.skills;
  const listen = useCallback((l: () => void) => (skills ? skills.listen(l) : never()), [skills]);
  const chosen = useSyncExternalStore(listen, () => skills?.chosen ?? -1);
  if (!skills) return null;
  return (
    <div className="picks" role="group" aria-label="Show skills" data-ui>
      {['All', ...GROUPS].map((name, i) => (
        <SignAction
          key={name}
          className="picks__key"
          label={name}
          {...(i ? { tone: css(SKILL_HUES[(i - 1) % SKILL_HUES.length]!) } : {})}
          pressed={chosen === i - 1}
          onClick={() => skills.show(i ? i - 1 : null)}
        />
      ))}
    </div>
  );
}
