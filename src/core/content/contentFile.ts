/**
 * Reads the text of `src/content/content.yaml`, the one file that holds the site's content (ADR-100).
 * Plain parsing, no schemas: scripts run it straight in Node. `validateContent.ts` checks the values.
 */
import { LineCounter, parseDocument } from 'yaml';

/** The file's top-level headings. Each can be imported alone: `@content/content.yaml?part=profile`. */
export const CONTENT_PARTS = [
  'profile',
  'socials',
  'nav',
  'city',
  'experience',
  'projects',
  'skills',
  'achievements',
  'education',
  'pages',
  'flags',
] as const;
export type ContentPart = (typeof CONTENT_PARTS)[number];

/** Plain lists in the file whose schemas expect them under a key. */
export const LIST_KEYS: Partial<Record<ContentPart, string>> = {
  socials: 'items',
  skills: 'groups',
  achievements: 'items',
  education: 'items',
};

export interface ContentFile {
  parts: Record<ContentPart, unknown>;
  /** The line a value is on, or its nearest parent's when the value itself is missing. */
  lineOf: (path: readonly PropertyKey[]) => number;
}

const NAME = 'src/content/content.yaml';

export function parseContentFile(text: string): ContentFile {
  const lineCounter = new LineCounter();
  const doc = parseDocument(text, { lineCounter });
  const [error] = doc.errors;
  if (error) throw new Error(`${NAME} can't be read: ${error.message}`);

  const raw = (doc.toJS() ?? {}) as Record<string, unknown>;
  const known: readonly string[] = CONTENT_PARTS;
  const extra = Object.keys(raw).find((k) => !known.includes(k));
  if (extra)
    throw new Error(`${NAME}: "${extra}" is not a part of this file. Is it indented too little?`);
  const missing = known.filter((k) => raw[k] == null);
  if (missing.length) throw new Error(`${NAME} has no "${missing.join('", "')}" part`);

  const parts = Object.fromEntries(
    CONTENT_PARTS.map((k) => {
      const key = LIST_KEYS[k];
      return [k, key ? { [key]: raw[k] } : raw[k]];
    }),
  ) as Record<ContentPart, unknown>;

  const lineOf: ContentFile['lineOf'] = (path) => {
    for (let n = path.length; n > 0; n--) {
      const node = doc.getIn(path.slice(0, n), true) as { range?: number[] } | undefined;
      if (node?.range) return lineCounter.linePos(node.range[0]!).line;
    }
    return 1;
  };
  return { parts, lineOf };
}
