/**
 * Feature flags (Brief §12, ADR-038), framework-free. A flag's value comes from, in rising
 * precedence:
 * 1. `flags` in `src/content/content.yaml` (the defaults; every flag must be listed),
 * 2. `PUBLIC_FLAG_<NAME>` env vars at build time (`aiChat` → `PUBLIC_FLAG_AI_CHAT`),
 * 3. the `lab_flags` cookie, which the adapter passes in only with a verified lab session (so the
 *    owner can preview a flag on production pages rendered per request, i.e. the lab).
 * Callers pass every input in; nothing here reads env, cookies or files.
 */
/** Every feature flag from Brief §12, plus `gyro` (scene tilt-to-look, phase 05). */
export const FLAG_NAMES = [
  'aiChat',
  'sceneThemeSwitcher',
  'soundFx',
  'labTeaser',
  'webgpu',
  'gyro',
] as const;
export type FlagName = (typeof FLAG_NAMES)[number];
export type Flags = Record<FlagName, boolean>;

export const LAB_FLAGS_COOKIE = 'lab_flags';

export type FlagSource = 'content.yaml' | 'env' | 'lab';
export interface FlagState {
  on: boolean;
  source: FlagSource;
}
export type ResolvedFlags = Record<FlagName, FlagState>;
type Overrides = Partial<Record<FlagName, boolean>>;

export const isFlagName = (name: unknown): name is FlagName =>
  typeof name === 'string' && (FLAG_NAMES as readonly string[]).includes(name);

/** `aiChat` → `PUBLIC_FLAG_AI_CHAT`. */
export const envKey = (name: FlagName): string =>
  `PUBLIC_FLAG_${name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase()}`;

function parseBool(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value;
  if (typeof value !== 'string') return undefined;
  const v = value.trim().toLowerCase();
  if (['1', 'true', 'on', 'yes'].includes(v)) return true;
  if (['0', 'false', 'off', 'no'].includes(v)) return false;
  return undefined; // unset or unclear: leave the default alone
}

/** The `PUBLIC_FLAG_*` values that are set and readable; others are ignored. */
export function envOverrides(env: Readonly<Record<string, unknown>>): Overrides {
  const out: Overrides = {};
  for (const name of FLAG_NAMES) {
    const value = parseBool(env[envKey(name)]);
    if (value !== undefined) out[name] = value;
  }
  return out;
}

/** `aiChat:1,soundFx:0`. Unknown names, bad values and oversized cookies are ignored. */
export function parseLabFlags(cookie: string | undefined | null): Overrides {
  const out: Overrides = {};
  if (!cookie || cookie.length > 512) return out;
  for (const pair of cookie.split(',')) {
    const [name, value] = pair.split(':');
    if (isFlagName(name) && (value === '1' || value === '0')) out[name] = value === '1';
  }
  return out;
}

export function serializeLabFlags(overrides: Overrides): string {
  return FLAG_NAMES.filter((n) => overrides[n] !== undefined)
    .map((n) => `${n}:${overrides[n] ? 1 : 0}`)
    .join(',');
}

/** Each flag's value and where it came from: defaults < env < lab. */
export function resolveFlags(input: {
  defaults: Flags;
  env?: Overrides;
  lab?: Overrides;
}): ResolvedFlags {
  const out = {} as ResolvedFlags;
  for (const name of FLAG_NAMES) {
    const lab = input.lab?.[name];
    const env = input.env?.[name];
    out[name] =
      lab !== undefined
        ? { on: lab, source: 'lab' }
        : env !== undefined
          ? { on: env, source: 'env' }
          : { on: input.defaults[name], source: 'content.yaml' };
  }
  return out;
}

/** Lab overrides on top of already resolved flags (keeps the env / content.yaml sources). */
export function withLabOverrides(base: ResolvedFlags, lab: Overrides): ResolvedFlags {
  const out = { ...base };
  for (const name of FLAG_NAMES) {
    const v = lab[name];
    if (v !== undefined) out[name] = { on: v, source: 'lab' };
  }
  return out;
}

export interface FlagReader {
  isEnabled(name: FlagName): boolean;
  /** Names of the flags that are on, in declaration order. */
  enabled(): FlagName[];
  resolved: ResolvedFlags;
}

export function createFlagReader(resolved: ResolvedFlags): FlagReader {
  return {
    resolved,
    isEnabled: (name) => resolved[name].on,
    enabled: () => FLAG_NAMES.filter((n) => resolved[n].on),
  };
}

/**
 * The lab panel's change: `on` / `off` set a lab override, `reset` drops it. Returns the new
 * overrides, or null for a request that names no known flag or action.
 */
export function applyLabFlagChange(
  current: Overrides,
  name: unknown,
  action: unknown,
): Overrides | null {
  if (!isFlagName(name)) return null;
  const next: Overrides = { ...current };
  if (action === 'on') next[name] = true;
  else if (action === 'off') next[name] = false;
  else if (action === 'reset') delete next[name];
  else return null;
  return next;
}
