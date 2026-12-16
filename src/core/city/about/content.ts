// The words on the About page (src/content/site/city.json).
import { copy } from '../content';

export type { Reader } from '../contentTypes';
export const { intro, experienceTitle, strengths, goodToKnow, contact } = copy.about;
export const activity = {
  github: {
    title: copy.about.activity.github.title,
    text: (n: string, since: string) =>
      copy.about.activity.github.text.replace('{count}', n).replace('{since}', since),
  },
  hours: copy.about.activity.hours,
  hint: copy.about.activity.hint,
};
