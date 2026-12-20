/**
 * Contrast over the scene: measure text against what is actually painted behind it (WCAG 1.4.3),
 * not against a token pair. For the text in view inside `root`:
 * 1. collect each text run's line boxes (Range rects), its colour (resolved through a canvas, so
 *    oklch/color-mix work) and the ratio it needs (4.5, or 3 for large text: ≥ 24px, or ≥ 18.66px
 *    and bold);
 * 2. make all text in `root` transparent and take a screenshot: what remains under the glyphs is
 *    the real background (scrims, chips, cards, the live canvas or the fallback poster);
 * 3. for each run, compute the contrast of its colour against every background pixel in its boxes
 *    and keep the 5th percentile: 95% of the background behind a run meets it, so a passing star
 *    streak cannot fail a run, but a bright building behind half a line does.
 * Method and thresholds are documented in docs/MOTION.md ("Text contrast over the scene").
 */
import type { Page } from '@playwright/test';

export interface ContrastRun {
  text: string;
  /** 5th-percentile contrast ratio against the painted background. */
  ratio: number;
  /** 4.5, or 3 for large text. */
  required: number;
}

const PROBE_ATTR = 'data-contrast-probe';
const PERCENTILE = 0.05;

interface Run {
  text: string;
  rects: { x: number; y: number; w: number; h: number }[];
  rgb: [number, number, number];
  required: number;
}

/** Text runs in view under `root`, with their boxes, colour and required ratio. */
async function collectRuns(page: Page, root: string, skip: string): Promise<Run[]> {
  return page.evaluate(
    ([sel, skip]) => {
      const host = document.querySelector(sel);
      if (!host) return [];
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const rgbOf = (css: string): [number, number, number] => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = '#000';
        ctx.fillStyle = css;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
        return [r!, g!, b!];
      };
      const runs: Run[] = [];
      let lastWord: Element | null = null;
      const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const text = n.textContent?.replace(/\s+/g, ' ').trim() ?? '';
        const el = n.parentElement;
        if (!text || !el) continue;
        const cs = getComputedStyle(el);
        // Screen-reader-only copy is clipped to nothing; Range rects would still report its line.
        if (cs.visibility !== 'visible' || el.closest('svg, .visually-hidden')) continue;
        if (skip && el.closest(skip)) continue;
        // Drawn as an outline, or on a canvas in place of these letters: there is no fill to measure.
        if (/, 0\)$/.test(cs.webkitTextFillColor)) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const rects = [...range.getClientRects()]
          .filter((r) => r.width > 2 && r.height > 2) // visually-hidden copy is 1×1
          .filter(
            (r) => r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth,
          )
          // Passing under a bar or button that stays put, that is what the visitor sees. Looked for every
          // 24 px along the line, so that no button is narrow enough to fall between two looks.
          .filter((r) =>
            Array.from({ length: Math.ceil((r.width + 16) / 24) + 1 }, (_, i) =>
              Math.min(r.left - 8 + i * 24, r.right + 8),
            )
              .flatMap((x) =>
                [r.top - 8, r.top + r.height / 2, r.bottom + 8].map((y) =>
                  document.elementFromPoint(x, y),
                ),
              )
              .every((top) => {
                // .tower: the roles pass under it on a phone. [data-consent-bar]: the first-visit
                // question sits fixed over the page bottom, and its own letters would read as the
                // background of whatever scrolls under it (ratios near 1:1 since ADR-075).
                const bar = top?.closest('button, a, header, .tower, [data-consent-bar]');
                return !bar || bar.contains(el);
              }),
          )
          .map((r) => ({ x: r.left, y: r.top, w: r.width, h: r.height }));
        if (rects.length === 0) continue;
        // A word split into letters to animate is still read as a word: one run, as if it were whole.
        const word = text.length === 1 ? el.parentElement : null;
        if (word && word === lastWord) {
          runs.at(-1)!.rects.push(...rects);
          continue;
        }
        lastWord = word;
        const size = parseFloat(cs.fontSize);
        const bold = parseInt(cs.fontWeight, 10) >= 700;
        const large = size >= 24 || (bold && size >= 18.66);
        runs.push({
          text: `${text.slice(0, 40)} <${el.className || el.parentElement?.className}>`,
          rects,
          rgb: rgbOf(cs.color),
          required: large ? 3 : 4.5,
        });
      }
      return runs;
    },
    [root, skip] as const,
  );
}

/** Measure every text run in view under `root` (see the file comment). */
export async function measureContrast(page: Page, root: string, skip = ''): Promise<ContrastRun[]> {
  // A reveal still sliding in moves the text between collecting its boxes and the screenshot, so
  // the boxes land on the moving tag's own border and glyphs (phase 11 CI, iphone-14: an amber tag
  // read 3.37:1). Wait for finite CSS animations and transitions; endless ones (scanlines) don't count.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity),
  );
  const runs = await collectRuns(page, root, skip);
  if (runs.length === 0) return [];
  await page.evaluate(
    ([sel, attr]) => {
      const style = document.createElement('style');
      style.id = 'contrast-probe-style';
      style.textContent = `[${attr}], [${attr}] * { color: transparent !important;
        -webkit-text-fill-color: transparent !important; text-shadow: none !important;
        text-decoration-color: transparent !important; caret-color: transparent !important;
        transition: none !important; }`;
      // Without transition: none, a colour transition (links, buttons) fades the
      // text out over its duration and Firefox screenshots it half-faded, so glyph pixels count
      // as "background" (T8f: "Details →" read 4.3:1 there, 9:1+ elsewhere).
      document.head.append(style);
      document.querySelector(sel)?.setAttribute(attr, '');
    },
    [root, PROBE_ATTR] as const,
  );
  // Let the transparent text paint before the shot. On a slow CI runner WebKit captured a frame
  // from before the style change, so glyphs counted as "background" (phase 11 CI: tags at 1.18:1).
  await page.evaluate(
    () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  );
  const shot = await page.screenshot({ scale: 'css' });
  await page.evaluate(
    ([sel, attr]) => {
      document.getElementById('contrast-probe-style')?.remove();
      document.querySelector(sel)?.removeAttribute(attr);
    },
    [root, PROBE_ATTR] as const,
  );

  return page.evaluate(
    async ({ png, runs, pct }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0);
      const lin = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      const lum = (r: number, g: number, b: number) =>
        0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      return runs.map((run) => {
        const fg = lum(...run.rgb);
        const ratios: number[] = [];
        for (const r of run.rects) {
          const x = Math.max(0, Math.floor(r.x));
          const y = Math.max(0, Math.floor(r.y));
          const w = Math.min(canvas.width - x, Math.ceil(r.w));
          const h = Math.min(canvas.height - y, Math.ceil(r.h));
          if (w <= 0 || h <= 0) continue;
          const d = ctx.getImageData(x, y, w, h).data;
          for (let i = 0; i < d.length; i += 4) {
            const bg = lum(d[i]!, d[i + 1]!, d[i + 2]!);
            ratios.push((Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05));
          }
        }
        ratios.sort((a, b) => a - b);
        const ratio = ratios[Math.floor(ratios.length * pct)] ?? 21;
        return { text: run.text, ratio: Math.round(ratio * 100) / 100, required: run.required };
      });
    },
    { png: shot.toString('base64'), runs, pct: PERCENTILE },
  );
}
