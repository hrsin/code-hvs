/**
 * The OG/Twitter card (1200×630) as a plain element tree in Satori's shape (`{ type, props }`),
 * so it stays framework-free and testable; the UI adapter renders it to PNG at build time.
 * Look: the site's HUD style (Brief §5): dark ground, cyan corner brackets, a mono eyebrow,
 * the display face for the title, stack chips, and the domain + name along the bottom rule.
 * Satori supports a subset of CSS (flexbox only); every node with several children is a flex box.
 */
import { tokens } from '@design/generated/tokens';

export const OG_SIZE = { width: 1200, height: 630 } as const;

export interface OgNode {
  type: string;
  props: { style?: Record<string, string | number>; children?: OgChild | OgChild[] };
}
type OgChild = OgNode | string;

export interface OgCardInput {
  /** Small mono label, e.g. `// project` (lower-case; shown upper-case). */
  eyebrow: string;
  title: string;
  description?: string | undefined;
  /** Up to four chips (stack, categories). */
  tags?: readonly string[] | undefined;
  /** Bottom rule: the site's domain and the owner's name. */
  domain: string;
  name: string;
}

/** Font families the renderer must register under these names. */
export const OG_FONTS = { display: 'Chakra Petch', mono: 'JetBrains Mono' } as const;

const c = tokens.color;
const PAD = { top: 72, x: 88, bottom: 56 } as const;
const MAX_TAGS = 4;
const MAX_DESCRIPTION = 160;

const el = (
  type: string,
  style: Record<string, string | number>,
  children?: OgChild | OgChild[],
): OgNode => ({ type, props: { style, ...(children === undefined ? {} : { children }) } });

/** Cut on a word boundary with an ellipsis, so long summaries never overflow the card. */
export function clip(text: string, max: number): string {
  const t = text.trim().replace(/\s+/g, ' ');
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:—–-]+$/, '')}…`;
}

/** Longer titles step down a size so they stay within three lines. */
export function titleSize(title: string): number {
  return title.length > 48 ? 60 : title.length > 28 ? 72 : 88;
}

function bracket(pos: 'tl' | 'tr' | 'bl' | 'br'): OgNode {
  const edge = 3;
  return el('div', {
    position: 'absolute',
    width: 56,
    height: 56,
    ...(pos[0] === 't' ? { top: 32, borderTop: `${edge}px solid ${c.primary}` } : {}),
    ...(pos[0] === 'b' ? { bottom: 32, borderBottom: `${edge}px solid ${c.primary}` } : {}),
    ...(pos[1] === 'l' ? { left: 32, borderLeft: `${edge}px solid ${c.primary}` } : {}),
    ...(pos[1] === 'r' ? { right: 32, borderRight: `${edge}px solid ${c.primary}` } : {}),
  });
}

export function ogCard(input: OgCardInput): OgNode {
  const tags = (input.tags ?? []).slice(0, MAX_TAGS);
  const description = input.description ? clip(input.description, MAX_DESCRIPTION) : undefined;
  const body: OgNode[] = [
    el(
      'div',
      { fontFamily: OG_FONTS.mono, fontSize: 26, letterSpacing: 4, color: c.primary },
      input.eyebrow.toUpperCase(),
    ),
    el(
      'div',
      {
        marginTop: 20,
        fontFamily: OG_FONTS.display,
        fontWeight: 700,
        fontSize: titleSize(input.title),
        lineHeight: 1.05,
        color: c.text,
      },
      input.title,
    ),
  ];
  if (description) {
    body.push(
      el(
        'div',
        {
          marginTop: 24,
          fontFamily: OG_FONTS.mono,
          fontSize: 26,
          lineHeight: 1.4,
          color: c['text-muted'],
        },
        description,
      ),
    );
  }
  if (tags.length) {
    body.push(
      el(
        'div',
        { display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 28 },
        tags.map((t) =>
          el(
            'div',
            {
              padding: '6px 14px',
              border: `2px solid ${c['border-strong']}`,
              borderRadius: 4,
              fontFamily: OG_FONTS.mono,
              fontSize: 22,
              color: c.text,
            },
            t,
          ),
        ),
      ),
    );
  }

  return el(
    'div',
    {
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      // Satori sizes boxes content-box: the padding is taken off the canvas size.
      width: OG_SIZE.width - PAD.x * 2,
      height: OG_SIZE.height - PAD.top - PAD.bottom,
      padding: `${PAD.top}px ${PAD.x}px ${PAD.bottom}px`,
      backgroundColor: c.bg,
      backgroundImage: `radial-gradient(circle at 85% 15%, ${c['primary-soft']}, transparent 55%)`,
    },
    [
      bracket('tl'),
      bracket('tr'),
      bracket('bl'),
      bracket('br'),
      el('div', { display: 'flex', flexDirection: 'column', flexGrow: 1 }, body),
      el(
        'div',
        {
          display: 'flex',
          justifyContent: 'space-between',
          paddingTop: 20,
          borderTop: `2px solid ${c.border}`,
          fontFamily: OG_FONTS.mono,
          fontSize: 24,
          color: c['text-muted'],
        },
        [el('div', { color: c.primary }, input.domain), el('div', {}, input.name)],
      ),
    ],
  );
}
