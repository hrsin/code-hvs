/**
 * Design-token schema (Brief §5, phase 02 T1).
 *
 * Each `src/design/tokens/<file>.json` has two levels:
 * - `primitive`: the raw values (nested groups of strings/numbers). Never emitted as CSS vars,
 *   so components can't bypass the semantic layer.
 * - `semantic`: `{ group: { key: value } }`. Each entry becomes `--<group>-<key>`. A value is
 *   either a literal or a reference `{<file>.<path.in.primitive>}`, e.g. `{color.cyan.400}`.
 *
 * Kept dependency-light (zod only) and free of `fs`, so tests and the build script share it.
 */
import { z } from 'zod';

export const TOKEN_FILES = [
  'color',
  'typography',
  'spacing',
  'radius',
  'motion',
  'z',
  'shadow',
] as const;
export type TokenFileName = (typeof TOKEN_FILES)[number];

export type TokenValue = string | number;
export type PrimitiveTree = { [key: string]: TokenValue | PrimitiveTree };

const tokenValue = z.union([z.string().min(1), z.number()]);
const primitiveTree: z.ZodType<PrimitiveTree> = z.lazy(() =>
  z.record(z.string().min(1), z.union([tokenValue, primitiveTree])),
);

const GROUP_RE = /^[a-z][a-z0-9-]*$/;
const KEY_RE = /^[a-z0-9][a-z0-9-]*$/;

export const tokenFileSchema = z
  .object({
    $description: z.string().optional(),
    primitive: primitiveTree,
    semantic: z.record(
      z.string().regex(GROUP_RE, 'semantic group must be kebab-case'),
      z.record(z.string().regex(KEY_RE, 'semantic key must be kebab-case'), tokenValue),
    ),
  })
  .strict();
export type TokenFile = z.infer<typeof tokenFileSchema>;
export type TokenSet = Record<TokenFileName, TokenFile>;
/** Resolved semantic tokens: `{ group: { key: value } }`, references replaced by literals. */
export type ResolvedTokens = Record<string, Record<string, TokenValue>>;

const REF_RE = /^\{([a-z][a-z0-9-]*)\.([^{}]+)\}$/;

/** Resolve one value. Returns the literal itself when it is not a `{file.path}` reference. */
export function resolveValue(set: Partial<TokenSet>, value: TokenValue): TokenValue {
  if (typeof value !== 'string') return value;
  const m = REF_RE.exec(value);
  if (!m) {
    if (value.includes('{')) throw new Error(`Malformed token reference "${value}"`);
    return value;
  }
  const [, file, path] = m as unknown as [string, string, string];
  const source = (set as Record<string, TokenFile | undefined>)[file];
  if (!source) throw new Error(`Unknown token file in reference "${value}"`);
  let node: TokenValue | PrimitiveTree | undefined = source.primitive;
  for (const part of path.split('.')) {
    node = typeof node === 'object' ? node[part] : undefined;
  }
  if (node === undefined || typeof node === 'object') {
    throw new Error(`Unresolved token reference "${value}"`);
  }
  return node;
}

/**
 * Validate raw JSON for every token file: schema shape, references resolve, and no two files
 * emit the same CSS variable. Throws one error listing every problem.
 */
export function parseTokenSet(raw: Record<string, unknown>): TokenSet {
  const errors: string[] = [];
  const set: Partial<TokenSet> = {};
  for (const name of TOKEN_FILES) {
    const result = tokenFileSchema.safeParse(raw[name]);
    if (result.success) set[name] = result.data;
    else
      errors.push(
        ...result.error.issues.map((i) => `${name}.json ${i.path.join('.')}: ${i.message}`),
      );
  }
  const seen = new Map<string, string>();
  for (const name of TOKEN_FILES) {
    const file = set[name];
    if (!file) continue;
    for (const [group, entries] of Object.entries(file.semantic)) {
      for (const [key, value] of Object.entries(entries)) {
        const cssVar = `--${group}-${key}`;
        const owner = seen.get(cssVar);
        if (owner) errors.push(`${name}.json: ${cssVar} already defined in ${owner}.json`);
        seen.set(cssVar, name);
        try {
          resolveValue(set, value);
        } catch (e) {
          errors.push(`${name}.json ${group}.${key}: ${(e as Error).message}`);
        }
      }
    }
  }
  if (errors.length) throw new Error(`Invalid design tokens:\n  ${errors.join('\n  ')}`);
  return set as TokenSet;
}

/** Flatten every file's semantic layer into one resolved map. */
export function resolveTokens(set: TokenSet): ResolvedTokens {
  const out: ResolvedTokens = {};
  for (const name of TOKEN_FILES) {
    for (const [group, entries] of Object.entries(set[name].semantic)) {
      const target = (out[group] ??= {});
      for (const [key, value] of Object.entries(entries)) target[key] = resolveValue(set, value);
    }
  }
  return out;
}
