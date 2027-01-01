import { useCallback, useSyncExternalStore } from 'react';
import { css } from '@core/city/halcyon/city/marks/billboard-plan';
import { SKILL_HUES } from '@core/city/halcyon/city/marks/skill-hues';
import { sceneContent } from '@core/city/halcyon/port/content';
import { CONTENT } from '@core/city/readContent';
import { useEngine } from './scene';
import { SignAction } from './sign/SignAction';

const SKILLS = sceneContent(CONTENT).skills;
const GROUPS = SKILLS.map((g) => g.name);
const never = () => () => {};

/** Lights one category of the skills on the city's tree, or all of them, each in its colour there. A click on a sign
 * of the tree does the same. In the film the tree stays as it is, and the category is told here in words. */
export function SkillPicks() {
  const engine = useEngine();
  const skills = engine?.skills;
  const listen = useCallback((l: () => void) => (skills ? skills.listen(l) : never()), [skills]);
  const chosen = useSyncExternalStore(listen, () => skills?.chosen ?? -1);
  if (!skills) return null;
  const names = engine?.film && SKILLS[chosen]?.items;
  return (
    <>
      <div
        className={`picks ${engine?.film ? 'picks--film' : ''}`}
        role="group"
        aria-label="Show skills"
        data-ui
      >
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
      <p className="picks__names" role="status" hidden={!names}>
        {names && names.join(' · ')}
      </p>
    </>
  );
}
