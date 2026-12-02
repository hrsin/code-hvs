/**
 * WCAG 2.x contrast check (phase 02 T3, Brief §5/§15) over every text-on-surface pair the
 * design system uses. Body text needs 4.5:1; large text and UI parts need 3:1.
 * `node scripts/check-contrast.ts` prints a table and exits 1 on any failure; the same pairs are
 * asserted in tests/unit/scripts/check-contrast.test.ts so `npm run verify` enforces them.
 */
import { pathToFileURL } from 'node:url';
import { loadTokenSet } from './tokens.load.ts';
import { resolveTokens } from './tokens.schema.ts';

export type Level = 'body' | 'large' | 'ui';
export const MIN_RATIO: Record<Level, number> = { body: 4.5, large: 3, ui: 3 };

export interface Pair {
  fg: string;
  bg: string;
  level: Level;
}

const SURFACES = ['bg', 'surface-1', 'surface-2'] as const;

/** Every foreground role on every surface, plus the "on-X" pairs used by filled buttons/tags. */
export const PAIRS: Pair[] = [
  ...(
    [
      'text',
      'text-muted',
      'primary',
      'primary-hover',
      'accent',
      'amber',
      'success',
      'danger',
    ] as const
  ).flatMap((fg) => SURFACES.map((bg) => ({ fg, bg, level: 'body' as const }))),
  // text-faint is reserved for large captions (Brief §5).
  ...SURFACES.map((bg) => ({ fg: 'text-faint', bg, level: 'large' as const })),
  // Focus ring must stand out from every surface (WCAG 1.4.11 non-text contrast).
  ...SURFACES.map((bg) => ({ fg: 'focus', bg, level: 'ui' as const })),
  { fg: 'on-primary', bg: 'primary', level: 'body' },
  { fg: 'on-primary', bg: 'primary-hover', level: 'body' },
  { fg: 'on-accent', bg: 'accent', level: 'body' },
  { fg: 'on-danger', bg: 'danger', level: 'body' },
  { fg: 'on-success', bg: 'success', level: 'body' },
];

export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`Expected #RRGGBB colour, got "${hex}"`);
  const n = Number.parseInt(m[1] as string, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}

export interface Row extends Pair {
  ratio: number;
  min: number;
  pass: boolean;
}

export function checkContrast(colors: Record<string, string | number>): Row[] {
  return PAIRS.map((p) => {
    const ratio = contrastRatio(String(colors[p.fg]), String(colors[p.bg]));
    const min = MIN_RATIO[p.level];
    return { ...p, ratio, min, pass: ratio >= min };
  });
}

export function formatTable(rows: Row[]): string {
  const head = '| fg | bg | level | ratio | min | |\n|---|---|---|---:|---:|---|';
  const body = rows.map(
    (r) =>
      `| ${r.fg} | ${r.bg} | ${r.level} | ${r.ratio.toFixed(2)} | ${r.min} | ${r.pass ? 'PASS' : 'FAIL'} |`,
  );
  return [head, ...body].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rows = checkContrast(resolveTokens(loadTokenSet()).color ?? {});
  console.log(formatTable(rows));
  const failed = rows.filter((r) => !r.pass);
  if (failed.length) {
    console.error(`\n${failed.length} pair(s) below WCAG AA.`);
    process.exit(1);
  }
  console.log(`\nAll ${rows.length} pairs meet WCAG AA.`);
}
