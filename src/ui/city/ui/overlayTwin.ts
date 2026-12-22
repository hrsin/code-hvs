import type { EngineHandle } from '@core/city/engine/Engine';
import { hudPalette } from '@core/city/showcase/applyPalette';
import { isDay } from './theme';

// The overlay's half of the day/night brush. A picture of the overlay in the other theme lies exactly over the real
// one, cut to the liquid's outlines, and the real one has the same shape cut away. The picture only looks: it takes
// no pointer, no focus, and screen readers don't see it. It lives in a shadow root, so the page's theme stays out.

/**
 * The pieces that change over, each cut on its own: a mask round several would switch off the blur of their glass.
 * A mask also ends at its element's box, so the pieces that draw past theirs have a clear border (brushCopy.css).
 */
const PIECES =
  '.ui__scrim, .brand, .rail, .hero__kicker, .hero__name, .hero__rest, .eyebrow, .panel__title, .panel__glass, .role-cards, .hud, .tip, .metro__spine';
/** Not in the picture: these look the same by day and by night, or aren't for the eye, or the brush stays off them. */
const LEFT_OUT = '.sky, .metro__wrap, .metro__overlay, .sc-root > :not(:first-child)';
/** the pieces with round corners (styles.css): px */
const ROUND: Record<string, number> = { '.panel__glass': 22 };
/** the same for a role's card (RoleCards.css) */
const ROLE_ROUND = 14;
const sized = (sizes: Record<string, number>, el: Element) =>
  Object.entries(sizes).find(([s]) => el.matches(s))?.[1] ?? 0;
/** px round a piece that its glow may still reach */
const GLOW = 48;

/** The page's own styles, with the theme read from the picture's root and the pointer's states from attributes. */
function styles(): CSSStyleSheet {
  let css = '';
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue; // another site's (an extension's)
    }
    for (const rule of rules) if (!(rule instanceof CSSFontFaceRule)) css += rule.cssText + '\n';
  }
  css = css
    .replace(/html\[data-theme=["']?day["']?\]/g, ':host([data-theme="day"])')
    .replace(/html:not\(\[data-theme=["']?day["']?\]\)/g, ':host(:not([data-theme="day"]))')
    .replace(/:where\(html:not\(\[data-city=["']?flat["']?\]\)\) /g, '') // brushCopy.css: always so here
    .replace(/:root\b/g, ':host')
    .replace(/(^|\n)body(?= \{)/g, '$1:host')
    .replace(/:hover\b/g, '[data-hover]')
    .replace(/:focus-visible\b/g, '[data-focus]');
  const out = new CSSStyleSheet();
  out.replaceSync(`${css}
    :host { display: contents; }
    *, *::before, *::after { pointer-events: none !important; }
    [data-left-out] { display: none !important; }
    [data-dry] { opacity: 0 !important; }
    /* a few strokes of haze, not a bank of it: the sunlit city should show */
    /* a white key by day and by night: only the real one is drawn */
    .role-cards__action { visibility: hidden; }
    .shine { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 7; fill: none; stroke: #fff; }
    :host(:not([data-theme="day"])) .shine { stroke: #ffe2b8; }
    :host([data-theme="day"]) .shine path:not(:last-child) { display: none; }
    .shine path:first-child { stroke-width: 13px; stroke-opacity: 0.16; }
    .shine path:nth-child(2) { stroke-width: 5px; stroke-opacity: 0.28; }
    .shine path:last-child { stroke-width: 1.5px; stroke-opacity: 0.95; }
    :host([data-theme="day"]) .ui__scrim { opacity: calc(var(--scrim, 1) * 0.5); }`);
  return out;
}

interface Piece {
  el: HTMLElement;
  /** px: the radius of its corners */
  round: number;
  /** the path in its mask */
  hole: SVGPathElement;
  lit: boolean;
}

const SVG = 'http://www.w3.org/2000/svg';

const draw = (line: number[]): string => {
  if (line.length < 6) return '';
  let d = 'M';
  for (let i = 0; i < line.length; i += 2)
    d += `${i ? 'L' : ''}${line[i].toFixed(1)} ${line[i + 1].toFixed(1)}`;
  return d + 'z';
};
/** a box, its corners clockwise */
const box = (x: number, y: number, w: number, h: number) => [
  x,
  y,
  x + w,
  y,
  x + w,
  y + h,
  x,
  y + h,
];
/** the same with round corners, r px */
const rounded = (x: number, y: number, w: number, h: number, r: number) =>
  [
    [x + w - r, y + r, -90],
    [x + w - r, y + h - r, 0],
    [x + r, y + h - r, 90],
    [x + r, y + r, 180],
  ].flatMap(([cx, cy, from]) =>
    Array.from({ length: 7 }, (_, i) => ((from! + i * 15) * Math.PI) / 180).flatMap((a) => [
      cx! + Math.cos(a) * r,
      cy! + Math.sin(a) * r,
    ]),
  );
const outline = (p: Piece, x: number, y: number, w: number, h: number) =>
  p.round ? rounded(x, y, w, h, p.round) : box(x, y, w, h);
const span = (line: number[]): [number, number, number, number] => {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < line.length; i += 2) {
    x0 = Math.min(x0, line[i]);
    x1 = Math.max(x1, line[i]);
    y0 = Math.min(y0, line[i + 1]);
    y1 = Math.max(y1, line[i + 1]);
  }
  return [x0, y0, x1, y1];
};
/** The part of an outline that lies on a plate: a convex one, its corners clockwise (Sutherland-Hodgman). */
function within(line: number[], plate: number[]): number[] {
  let from = line;
  for (let e = 0; e < plate.length; e += 2) {
    const [ax, ay] = [plate[e], plate[e + 1]];
    const [bx, by] = [plate[(e + 2) % plate.length], plate[(e + 3) % plate.length]];
    const side = (x: number, y: number) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    const to: number[] = [];
    for (let i = 0; i < from.length; i += 2) {
      const j = (i + 2) % from.length;
      const s = side(from[i], from[i + 1]);
      const t = side(from[j], from[j + 1]);
      if (s >= 0) to.push(from[i], from[i + 1]);
      if (s >= 0 !== t >= 0)
        to.push(
          from[i] + ((from[j] - from[i]) * s) / (s - t),
          from[i + 1] + ((from[j + 1] - from[i + 1]) * s) / (s - t),
        );
    }
    from = to;
  }
  return from;
}

export function brushCopy(engine: EngineHandle): { update(): void; stop(): void } {
  const roots = ['.ui', '.sc-root', '.metro']
    .map((s) => document.querySelector<HTMLElement>(s)!)
    .filter(Boolean);
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.inert = true;
  host.style.display = 'none';
  const shadow = host.attachShadow({ mode: 'closed' });
  shadow.adoptedStyleSheets = [styles()];

  // a mask for each piece
  const holes = document.createElementNS(SVG, 'svg');
  holes.setAttribute('aria-hidden', 'true');
  holes.style.cssText = 'position:absolute;width:0;height:0';

  // the scene lights the liquid's rim, but a panel lies over the scene: there the rim is drawn again
  const shine = document.createElementNS(SVG, 'svg');
  shine.setAttribute('class', 'shine');
  const rims = [0, 1, 2].map(() => shine.appendChild(document.createElementNS(SVG, 'path')));

  // ---------- the picture ----------
  const twin = new WeakMap<Node, Node>();
  let pieces: Piece[] = [];
  let stale = true; // the list of pieces
  const showcase = roots.find((r) => r.matches('.sc-root'));

  const copyOf = (n: Node): Node => {
    const c = n.cloneNode(false);
    twin.set(n, c);
    if (n instanceof Element && n.matches(LEFT_OUT)) {
      (c as Element).setAttribute('data-left-out', '');
      return c; // and nothing inside it
    }
    for (const child of n.childNodes) c.appendChild(copyOf(child));
    return c;
  };
  // the showcase's HUD takes its colours from the scene: the other time of day's
  const recolour = () => {
    const c = showcase && (twin.get(showcase) as HTMLElement);
    const { palette, otherPalette } = engine.showcase;
    if (!c || !palette || !otherPalette) return;
    hudPalette(otherPalette, c);
    c.dataset.mode = otherPalette.mode;
    const now = showcase.style.getPropertyValue('--accent');
    for (const [accent, tuned] of palette.accents)
      if (tuned === now)
        c.style.setProperty('--accent', otherPalette.accents.get(accent) ?? accent);
  };
  const follow = (records: MutationRecord[]) => {
    for (const r of records) {
      const c = twin.get(r.target);
      if (!c) continue;
      if (r.type === 'characterData') c.nodeValue = r.target.nodeValue;
      else if (r.type === 'attributes') {
        const name = r.attributeName!;
        const value = (r.target as Element).getAttribute(name);
        if (value === null) (c as Element).removeAttribute(name);
        else (c as Element).setAttribute(name, value);
        if (r.target === showcase) recolour();
      } else {
        if (c instanceof Element && c.hasAttribute('data-left-out')) continue;
        stale = true;
        for (const gone of r.removedNodes) {
          const g = twin.get(gone);
          if (g?.parentNode === c) g.parentNode.removeChild(g);
          twin.delete(gone);
        }
        r.target.childNodes.forEach((n, i) => {
          const want = twin.get(n) ?? copyOf(n);
          if (c.childNodes[i] !== want) c.insertBefore(want, c.childNodes[i] ?? null);
        });
      }
    }
  };
  const watcher = new MutationObserver(follow);
  for (const r of roots) {
    shadow.appendChild(copyOf(r));
    watcher.observe(r, { subtree: true, childList: true, attributes: true, characterData: true });
  }
  recolour();
  shadow.appendChild(shine);
  document.body.append(holes, host);

  // ---------- cutting it out ----------
  // The picture is clipped to the liquid. The real pieces can't be: a clip also takes away what the pointer can reach.
  // They get an SVG mask, which only changes what is seen.
  let made = 0;
  const holeFor = (): SVGPathElement => {
    const mask = document.createElementNS(SVG, 'mask');
    const all = {
      id: `brush-hole-${made++}`,
      maskUnits: 'userSpaceOnUse',
      maskContentUnits: 'userSpaceOnUse',
      x: 0,
      y: 0,
    };
    for (const [k, v] of Object.entries(all)) mask.setAttribute(k, String(v));
    mask.style.setProperty('mask-type', 'alpha');
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('fill-rule', 'evenodd');
    mask.append(path);
    holes.append(mask);
    return path;
  };
  const dry = (p: Piece) => {
    p.lit = false;
    p.el.style.removeProperty('mask-image');
    const c = twin.get(p.el) as HTMLElement | undefined;
    c?.style.removeProperty('clip-path');
    c?.setAttribute('data-dry', '');
  };

  // the picture has no pointer and no focus of its own
  let marked: [Element, string][] = [];
  const states = () => {
    const next: [Element, string][] = [];
    const find = (selector: string, name: string) => {
      for (const el of document.querySelectorAll(selector)) {
        const c = twin.get(el);
        if (c instanceof Element) next.push([c, name]);
      }
    };
    find(':hover', 'data-hover');
    find(':focus-visible', 'data-focus');
    for (const [c, name] of marked)
      if (!next.some((m) => m[0] === c && m[1] === name)) c.removeAttribute(name);
    for (const [c, name] of next) if (!c.hasAttribute(name)) c.setAttribute(name, '');
    marked = next;
  };

  const collect = () => {
    stale = false;
    const was = new Map(pieces.map((p) => [p.el, p]));
    const els = roots.flatMap((r) => [...r.querySelectorAll<HTMLElement>(PIECES)]);
    // the showcase's HUD: the frame's parts, and the buttons one by one
    const frame = showcase?.firstElementChild;
    if (frame)
      for (const el of frame.children)
        els.push(...((el.matches('nav') ? [...el.children] : [el]) as HTMLElement[]));
    for (const p of pieces) if (!els.includes(p.el)) p.hole.parentElement?.remove();
    pieces = els.map(
      (el) =>
        was.get(el) ?? {
          el,
          round: sized(ROUND, el),
          hole: holeFor(),
          lit: false,
        },
    );
    for (const p of pieces)
      if (!p.lit) (twin.get(p.el) as HTMLElement | undefined)?.setAttribute('data-dry', '');
  };

  let on = false;
  const update = () => {
    const lines = engine.brush.outlines;
    if (!lines.length) {
      if (!on) return;
      on = false;
      pieces.forEach((p) => p.lit && dry(p));
      host.style.display = 'none';
      return;
    }
    follow(watcher.takeRecords());
    if (stale) collect();
    if (!on) {
      on = true;
      host.style.display = 'contents';
    }
    const theme = isDay() ? 'night' : 'day';
    if (host.dataset.theme !== theme) host.dataset.theme = theme;
    states();

    // measure everything first, then write
    const spans = lines.map(span);
    const under = pieces.map(({ el }) => {
      if (el.closest<HTMLElement>('.panel')?.style.visibility === 'hidden') return null;
      const b = el.getBoundingClientRect();
      if (!b.width) return null;
      return spans.some(
        ([x0, y0, x1, y1]) =>
          x1 > b.left - GLOW && x0 < b.right + GLOW && y1 > b.top - GLOW && y0 < b.bottom + GLOW,
      )
        ? b
        : null;
    });
    pieces.forEach((p, i) => {
      const b = under[i];
      const c = twin.get(p.el) as HTMLElement | undefined;
      if (!b || !c) return void (p.lit && dry(p));
      if (!p.lit) {
        p.lit = true;
        c.removeAttribute('data-dry');
        p.el.style.maskImage = `url(#${p.hole.parentElement!.id})`;
      }
      const { width: w, height: h } = b;
      const plate = outline(p, 0, 0, w, h);
      let shape = '';
      for (const line of lines) {
        const own = line.map((v, j) => v - (j % 2 ? b.top : b.left));
        shape += draw(within(own, plate));
      }
      const mask = p.hole.parentElement!;
      if (mask.getAttribute('width') !== `${w}`) mask.setAttribute('width', `${w}`);
      if (mask.getAttribute('height') !== `${h}`) mask.setAttribute('height', `${h}`);
      p.hole.setAttribute('d', draw(plate) + shape);
      c.style.clipPath = `path(evenodd, "${shape || 'M0 0'}")`;
      // what attributes don't carry
      if (c.scrollTop !== p.el.scrollTop) c.scrollTop = p.el.scrollTop;
      for (const f of p.el.querySelectorAll<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >('input, textarea, select')) {
        const g = twin.get(f) as HTMLInputElement | undefined;
        if (g && g.value !== f.value) g.value = f.value;
      }
      for (const cv of p.el.querySelectorAll('canvas')) {
        const to = twin.get(cv) as HTMLCanvasElement | undefined;
        const ctx = cv.width && cv.height ? to?.getContext('2d') : null;
        if (!to || !ctx) continue;
        if (to.width !== cv.width) to.width = cv.width;
        if (to.height !== cv.height) to.height = cv.height;
        ctx.clearRect(0, 0, to.width, to.height);
        ctx.drawImage(cv, 0, 0);
      }
    });
    let plates = '';
    pieces.forEach((p, i) => {
      const b = under[i];
      if (!b) return;
      if (p.el.matches('.panel__glass'))
        plates += draw(outline(p, b.left, b.top, b.width, b.height));
      // a card of its own for each role, as far as its scroller shows it
      if (p.el.matches('.role-cards'))
        for (const card of p.el.querySelectorAll('.role')) {
          const c = card.getBoundingClientRect();
          plates += draw(
            within(
              rounded(c.left, c.top, c.width, c.height, ROLE_ROUND),
              box(b.left, b.top, b.width, b.height),
            ),
          );
        }
    });
    shine.style.display = plates ? '' : 'none';
    if (plates) {
      const edge = lines.map(draw).join('');
      for (const r of rims) r.setAttribute('d', edge);
      shine.style.clipPath = `path("${plates}")`;
    }
    // our own masks on the real pieces are not news
    watcher.takeRecords();
  };

  return {
    update,
    stop() {
      watcher.disconnect();
      pieces.forEach(dry);
      host.remove();
      holes.remove();
    },
  };
}
