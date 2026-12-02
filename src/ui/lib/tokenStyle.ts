/**
 * Instance-level token overrides (Brief §6, level 3): `tokens={{ bg: 'accent' }}` on a component
 * becomes `--btn-bg: var(--color-accent)` inline. Values are token names, resolved against the
 * generated token set, so typos fall through visibly instead of silently picking a raw colour.
 */
import { tokens } from '@design/generated/tokens';
import { devWarn } from '@core/utils/env';

const TOKEN_GROUPS = tokens as unknown as Record<string, Record<string, unknown>>;
const RAW_CSS =
  /^(var\(|#|rgb|hsl|oklch|oklab|color-mix|calc|clamp|min\(|max\(|transparent|currentColor|none|inherit|-?\d)/i;

/**
 * Resolve a token reference to a CSS value.
 * - `'accent'` with group hint `'color'` → `var(--color-accent)`
 * - `'radius-lg'` / `'glow-accent'` (group-key) → `var(--radius-lg)`
 * - raw CSS (`var(...)`, `calc(...)`, numbers, keywords) passes through unchanged.
 */
export function tokenRef(value: string, groupHint?: string): string {
  if (RAW_CSS.test(value)) return value;
  if (groupHint && TOKEN_GROUPS[groupHint] && value in TOKEN_GROUPS[groupHint]) {
    return `var(--${groupHint}-${value})`;
  }
  for (const group of Object.keys(TOKEN_GROUPS)) {
    if (value.startsWith(`${group}-`) && value.slice(group.length + 1) in TOKEN_GROUPS[group]!) {
      return `var(--${value})`;
    }
  }
  if (value in TOKEN_GROUPS.color!) return `var(--color-${value})`;
  devWarn(`Unknown token "${value}"`);
  return value;
}

/** Does `group` contain `key`? (e.g. hasToken('color', 'on-accent')) */
export function hasToken(group: string, key: string): boolean {
  return Boolean(TOKEN_GROUPS[group] && key in TOKEN_GROUPS[group]);
}

/**
 * Build `--prefix-key: value;` declarations. `groups` hints which token group each key reads
 * from (bg → color, radius → radius, glow → glow …).
 */
export function componentTokenStyle(
  prefix: string,
  map: Record<string, string | undefined> | undefined,
  groups: Record<string, string> = {},
): string {
  if (!map) return '';
  return Object.entries(map)
    .filter((e): e is [string, string] => typeof e[1] === 'string' && e[1].length > 0)
    .map(([key, value]) => `--${prefix}-${key}: ${tokenRef(value, groups[key])}`)
    .join('; ');
}

type StylePart = string | Record<string, string | number | undefined> | null | undefined | false;

/** Merge style strings/objects into one inline style string (later parts win). */
export function mergeStyle(...parts: StylePart[]): string | undefined {
  const out = parts
    .map((p) =>
      !p
        ? ''
        : typeof p === 'string'
          ? p.trim().replace(/;$/, '')
          : Object.entries(p)
              .filter(([, v]) => v !== undefined && v !== '')
              .map(([k, v]) => `${k}: ${v}`)
              .join('; '),
    )
    .filter(Boolean)
    .join('; ');
  return out || undefined;
}
