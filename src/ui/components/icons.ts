/** Icon names available in the sprite (IconSprite.astro). */
export const ICON_NAMES = [
  'github',
  'linkedin',
  'mail',
  'download',
  'arrow-right',
  'external',
  'copy',
  'check',
  'x',
  'menu',
  'sound-on',
  'sound-off',
  'trophy',
] as const;

export type IconName = (typeof ICON_NAMES)[number];
