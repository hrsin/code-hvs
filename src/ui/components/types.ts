/** Shared prop types for components (kept out of .astro files so any module can import them). */
export type TextVariant =
  'display' | 'h1' | 'h2' | 'h3' | 'h4' | 'body' | 'muted' | 'mono' | 'label';
export type TextTone = 'default' | 'muted' | 'faint' | 'primary' | 'accent' | 'amber';
export type ButtonVariant = 'primary' | 'ghost' | 'hud' | 'danger' | 'link';
export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonTokenKey =
  | 'bg'
  | 'bg-hover'
  | 'fg'
  | 'fg-hover'
  | 'border'
  | 'border-hover'
  | 'radius'
  | 'glow'
  | 'glow-active'
  | 'font';
