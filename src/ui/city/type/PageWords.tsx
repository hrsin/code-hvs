import { Fragment, useEffect, useRef, type CSSProperties } from 'react';
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { css, hash, readColors } from '@core/city/about/shared/color';
import { clamp01, fill, onPageScroll, still, useSeen, useServed } from './effects';
import './pageWords.css';

// The moving words of the pages over the city (About, Projects). Each plays once, as it comes into view.

gsap.registerPlugin(SplitText);

type Tag = 'h1' | 'h2' | 'h3' | 'p';

/** A heading whose letters rise from behind the edge of their line. */
export function Rise({ as: As = 'h2', text }: { as?: Tag; text: string }) {
  const el = useRef<HTMLHeadingElement & HTMLParagraphElement>(null);
  const there = useServed(el);
  const seen = useSeen(el);
  useEffect(() => {
    if (!seen || there || still.matches) return;
    let split: SplitText | undefined;
    let gone = false;
    void document.fonts.ready.then(() => {
      if (gone) return;
      split = SplitText.create(el.current!, {
        type: 'lines,words,chars',
        mask: 'lines',
        linesClass: 'rise__line',
      });
      gsap.from(split.chars, {
        yPercent: 115,
        duration: 0.85,
        ease: 'power4.out',
        stagger: { amount: Math.min(0.5, split.chars.length * 0.016) },
        onComplete: () => split!.revert(),
      });
    });
    return () => {
      gone = true;
      if (split) gsap.killTweensOf(split.chars);
      split?.revert();
    };
  }, [seen, there]);
  return (
    <As ref={el} className="waits" data-seen={seen || there}>
      {text}
    </As>
  );
}

/** A paragraph that comes in softly, line by line, and is then left alone. */
export function Soft({ text, className = '' }: { text: string; className?: string }) {
  const el = useRef<HTMLParagraphElement>(null);
  const there = useServed(el);
  const seen = useSeen(el);
  useEffect(() => {
    if (!seen || there || still.matches) return;
    let split: SplitText | undefined;
    let gone = false;
    void document.fonts.ready.then(() => {
      if (gone) return;
      split = SplitText.create(el.current!, { type: 'lines', aria: 'none' });
      gsap.from(split.lines, {
        y: 14,
        opacity: 0,
        duration: 0.6,
        ease: 'power2.out',
        stagger: 0.07,
        onComplete: () => split!.revert(),
      });
    });
    return () => {
      gone = true;
      if (split) gsap.killTweensOf(split.lines);
      split?.revert();
    };
  }, [seen, there]);
  return (
    <p ref={el} className={`waits ${className}`} data-seen={seen || there}>
      {text}
    </p>
  );
}

/** ms a statement takes to light up by itself, and how long it waits for what stands over it */
const LIGHT_MS = 2600;
const LIGHT_WAIT = 700;

/** A statement that lights up word by word, by itself, once it is in view. */
export function Statement({ text }: { text: string }) {
  const el = useRef<HTMLParagraphElement>(null);
  const there = useServed(el);
  const seen = useSeen(el);
  useEffect(() => {
    if (there || still.matches) return;
    const words = el.current!.querySelectorAll('span');
    fill(words, 0);
    if (!seen) return;
    let raf = 0;
    const start = performance.now() + LIGHT_WAIT;
    const frame = (now: number) => {
      const p = clamp01((now - start) / LIGHT_MS);
      fill(words, p);
      if (p < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [seen, there]);
  return (
    <p ref={el} className="statement">
      {text.split(' ').map((w, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span>{w}</span>
        </Fragment>
      ))}
    </p>
  );
}

/** A very large name that slides across as it is scrolled past, and leans with the speed. */
export function Drift({ text }: { text: string }) {
  const el = useRef<HTMLHeadingElement>(null);
  const ink = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (still.matches) return;
    return onPageScroll(el.current!, (box, speed) => {
      if (box.bottom < -200 || box.top > innerHeight + 200) return;
      const left = clamp01((box.top - innerHeight * 0.3) / (innerHeight * 0.7)); // 1 at the foot of the window … 0 where it is read
      const lean = Math.max(-14, Math.min(14, speed * -5));
      ink.current!.style.transform = `translateX(${(left * left * 16).toFixed(2)}vw) skewX(${lean.toFixed(2)}deg)`;
    });
  }, []);
  return (
    <h2 ref={el} className="drift">
      <span ref={ink}>{text}</span>
    </h2>
  );
}

const PITCH = 4; // px between dots, as in .grain-figure
const REACH = 70; // px the dots come in from

/** A figure made of grain, its dots gathering into the number. */
export function Gather({ text }: { text: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const seen = useSeen(box);
  useEffect(() => {
    if (!seen || still.matches) return;
    let raf = 0;
    let gone = false;
    void document.fonts.ready.then(() => {
      if (gone) return;
      const figure = box.current!.firstElementChild as HTMLElement;
      const c = readColors(figure, { deep: '--grain-deep', body: '--grain', lit: '--grain-lit' });
      const w = figure.offsetWidth;
      const h = figure.offsetHeight;
      // where the number's ink is
      const ink = document.createElement('canvas');
      ink.width = w;
      ink.height = h;
      const pen = ink.getContext('2d', { willReadFrequently: true })!;
      const s = getComputedStyle(figure);
      pen.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      const m = pen.measureText(text);
      pen.fillText(
        text,
        0,
        (h - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent,
      );
      const px = pen.getImageData(0, 0, w, h).data;
      const dots: { x: number; y: number; dx: number; dy: number; wait: number; tint: number }[] =
        [];
      for (let y = PITCH / 2; y < h; y += PITCH) {
        for (let x = PITCH / 2; x < w; x += PITCH) {
          if (px[(Math.floor(y) * w + Math.floor(x)) * 4 + 3] < 120) continue;
          const a = hash(x, y) * Math.PI * 2;
          const d = REACH * (0.25 + 0.75 * hash(y, x));
          dots.push({
            x,
            y,
            dx: Math.cos(a) * d,
            dy: Math.sin(a) * d,
            wait: (x / w) * 0.3 + hash(x, y, 2) * 0.2,
            tint: hash(x, y, 3),
          });
        }
      }
      const cv = canvas.current!;
      const dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = (w + REACH * 2) * dpr;
      cv.height = (h + REACH * 2) * dpr;
      cv.style.width = `${w + REACH * 2}px`;
      cv.style.height = `${h + REACH * 2}px`;
      const ctx = cv.getContext('2d')!;
      const colors = [css(c.deep), css(c.body), css(c.lit)];
      const start = performance.now();
      const frame = (now: number) => {
        const t = (now - start) / 1250;
        if (t >= 1) {
          box.current!.dataset.whole = 'true'; // the real text takes over
          return;
        }
        raf = requestAnimationFrame(frame);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w + REACH * 2, h + REACH * 2);
        for (const d of dots) {
          const k = 1 - (1 - clamp01((t - d.wait) / 0.5)) ** 3;
          if (!k) continue;
          ctx.globalAlpha = k;
          ctx.fillStyle = colors[d.tint > 0.95 ? 2 : d.tint > 0.25 ? 1 : 0];
          ctx.fillRect(
            REACH + d.x + d.dx * (1 - k) - 1.6,
            REACH + d.y + d.dy * (1 - k) - 1.6,
            3.2,
            3.2,
          );
        }
      };
      raf = requestAnimationFrame(frame);
    });
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
    };
  }, [seen, text]);
  return (
    <span
      ref={box}
      className="gather"
      data-whole="false"
      style={{ '--reach': `${-REACH}px` } as CSSProperties}
    >
      <span className="grain-figure">{text}</span>
      <canvas ref={canvas} aria-hidden="true" />
    </span>
  );
}
