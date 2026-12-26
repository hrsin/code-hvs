import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ARRIVED_KEY } from '@core/city/arrival';
import { identity } from '@core/city/content';
import { face, measureWith } from '@core/city/opening/lettering';
import { lockup, type Row } from '@core/city/opening/lockup';
import { BACK, openingAt, TEMPO, TEMPO_TOUCH } from '@core/city/opening/sheet';
import { hasFinePointer } from '@core/utils/media';
import { SignAction } from './sign/SignAction';
import './opening.css';
import { media } from '@core/city/media';

const slim = media('(max-width: 760px), (max-aspect-ratio: 9/10)');
/** keys that do nothing alone */
const LONE = new Set(['Control', 'Shift', 'Alt', 'Meta', 'CapsLock']);
/** the letter one flies through: it has a stem without a hole in it */
const WAY = 'I';

interface Name {
  rows: Row[];
  /** the middle of the way in */
  eye: { x: number; y: number };
}

function layName(pen: CanvasRenderingContext2D, w: number, h: number): Name {
  const measure = measureWith(pen);
  const rows = lockup(identity.name, w, h, measure);
  const row = rows.findLast((r) => r.word.includes(WAY)) ?? rows.at(-1)!;
  const before = measure(row.word.slice(0, Math.max(0, row.word.indexOf(WAY)))).width;
  const letter = measure(row.word.includes(WAY) ? WAY : row.word[0]!);
  const k = row.size / 100;
  return {
    rows,
    eye: { x: row.x + (before + letter.width / 2) * k, y: row.y - (letter.cap * k) / 2 },
  };
}

type Props = {
  /** 0..1 of the city that is there */
  progress: number;
  ready: boolean;
  /** metres to stand the camera behind its place */
  onBack: (metres: number) => void;
  /** the page takes over */
  onOver: () => void;
};

/**
 * A first visit begins in mist, in the colours of the city's own view (ADR-105). The owner's name fills as the city
 * loads, turns to clear glass, and the visitor flies through it. Any key, wheel or touch ends it at once.
 * On touch devices it does not wait for the city, and is over in about a second (ADR-110).
 */
export function Opening({ progress, ready, onBack, onOver }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef({ progress, ready, onBack, onOver });
  now.current = { progress, ready, onBack, onOver };
  const [quick] = useState(() => !hasFinePointer()); // over before anyone could press Skip
  const skip = useRef(() => {});
  const [gone, setGone] = useState(false); // the words and the button leave as the name opens

  // said once the place for it is there: a screen reader leaves out what comes along with it
  const [said, setSaid] = useState('');
  useEffect(() => setSaid('Building the city'), []);

  // over the page from its first moment, not one paint later
  useLayoutEffect(() => {
    document.documentElement.dataset.opening = '';
    return () => {
      delete document.documentElement.dataset.opening;
      delete document.documentElement.dataset.arrive;
    };
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(ARRIVED_KEY, '1');
    } catch {
      /* storage blocked: then it did not play either (arrival.ts) */
    }
    const cv = canvas.current!;
    const pen = cv.getContext('2d')!;
    const style = getComputedStyle(document.documentElement);
    const read = (name: string) => style.getPropertyValue(name).trim();
    const mist = new Image();
    let w = 0;
    let h = 0;
    let dpr = 1;
    let name: Name | null = null;
    let raf = 0;
    let began = 0; // when it was first seen: a tab in the background has not begun
    let opened = 0;
    let shown = 0;
    let last = 0;
    let back = BACK;
    let over = false;
    const { wait, length } = quick ? TEMPO_TOUCH : TEMPO;

    const size = () => {
      w = innerWidth;
      h = innerHeight;
      dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = w * dpr;
      cv.height = h * dpr;
      name = layName(pen, w, h);
      const view = /url\(["']?(.+?)["']?\)/.exec(read('--mist-view'))?.[1];
      if (view && mist.src !== view) mist.src = view;
    };
    const each = (draw: 'fillText' | 'strokeText') => {
      for (const r of name!.rows) {
        pen.font = face(r.size);
        pen[draw](r.word, r.x, r.y);
      }
    };
    const paintMist = () => {
      const veil = read('--mist');
      pen.fillStyle = `rgb(${veil})`;
      pen.fillRect(0, 0, w, h);
      if (!mist.complete || !mist.naturalWidth) return;
      const k = Math.max(w / mist.naturalWidth, h / mist.naturalHeight);
      const [iw, ih] = [mist.naturalWidth * k, mist.naturalHeight * k];
      pen.imageSmoothingQuality = 'high';
      pen.drawImage(mist, (w - iw) / 2, (h - ih) / 2, iw, ih);
      pen.fillStyle = `rgb(${veil} / ${read('--mist-veil')})`;
      pen.fillRect(0, 0, w, h);
    };

    const end = () => {
      if (over) return;
      over = true;
      cancelAnimationFrame(raf);
      // the camera comes the rest of the way by itself
      const { onBack, onOver } = now.current;
      const from = performance.now();
      const start = back;
      const settle = (t: number) => {
        const p = Math.min(1, (t - from) / 700);
        onBack(start * (1 - p) ** 3);
        if (p < 1) requestAnimationFrame(settle);
      };
      if (start > 0) requestAnimationFrame(settle);
      onOver();
    };

    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      began ||= last ||= t;
      const { progress, ready, onBack } = now.current;
      const m = openingAt(opened ? t - opened : 0, slim.matches, length);
      back = m.back;
      onBack(back);
      if (m.over) return end();

      // as quick on every screen, however many pictures it shows in a second
      if (quick) shown = Math.min(1, (t - began) / wait);
      else shown += ((ready ? 1 : progress) - shown) * (1 - Math.exp((last - t) / 210));
      last = t;
      const colour = read('--opening-fill');
      pen.setTransform(dpr, 0, 0, dpr, 0, 0);
      pen.globalCompositeOperation = 'source-over';
      pen.globalAlpha = 1;
      pen.clearRect(0, 0, w, h);
      paintMist();
      pen.fillStyle = pen.strokeStyle = colour;
      pen.lineJoin = 'round';
      if (!opened) {
        pen.globalAlpha = 0.2;
        each('fillText');
        pen.globalAlpha = 1;
        pen.save();
        pen.beginPath();
        pen.rect(0, 0, w * (0.04 + shown * 0.96), h);
        pen.clip();
        each('fillText');
        pen.restore();
        if ((ready && shown > 0.985) || t - began >= wait) {
          opened = t;
          cv.style.background = 'none';
          setGone(true);
        }
        return;
      }
      const { eye } = name!;
      const k = m.zoom;
      const at = (middle: number, from: number) => from + (middle - from) * m.pan - from * k;
      pen.setTransform(dpr * k, 0, 0, dpr * k, dpr * at(w / 2, eye.x), dpr * at(h / 2, eye.y));
      pen.lineWidth = (slim.matches ? 3 : 5) / k; // a rim of metal keeps the letters' shape
      pen.globalAlpha = m.mist;
      each('strokeText');
      pen.globalAlpha = 1;
      pen.globalCompositeOperation = 'destination-out';
      each('fillText');
      pen.globalCompositeOperation = 'source-over';
      if (m.fill > 0) {
        pen.globalAlpha = m.fill;
        each('fillText');
      }
      if (m.mist < 1) {
        pen.setTransform(1, 0, 0, 1, 0, 0);
        pen.globalCompositeOperation = 'destination-out';
        pen.globalAlpha = 1 - m.mist;
        pen.fillRect(0, 0, cv.width, cv.height);
      }
    };

    size();
    frame(performance.now()); // at once: the name stands in the mist already (Nameplate.astro)
    void document.fonts.load(face(100), 'A').then(size, () => {}); // the Latin letters' file alone
    // Whoever wants to get on, gets on. The key is spent on that: behind the mist it would fly the city, or start the car.
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || LONE.has(e.key)) return; // the browser's, or a screen reader's
      if ((e.target as Element | null)?.closest?.('.opening') && ['Enter', ' '].includes(e.key))
        return; // the button's own
      if (e.key !== 'Tab') {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      end();
    };
    const passive = { passive: true } as const;
    addEventListener('resize', size);
    addEventListener('keydown', key, true);
    addEventListener('wheel', end, passive);
    addEventListener('touchmove', end, passive);
    skip.current = end;
    return () => {
      over = true;
      cancelAnimationFrame(raf);
      removeEventListener('resize', size);
      removeEventListener('keydown', key, true);
      removeEventListener('wheel', end);
      removeEventListener('touchmove', end);
    };
  }, [quick]);

  return (
    <div className="opening" data-gone={gone || undefined}>
      <canvas ref={canvas} aria-hidden="true" onPointerDown={() => skip.current()} />
      <div className="opening__foot" inert={gone}>
        <p role="status" className={quick ? 'visually-hidden' : undefined}>
          {said}
        </p>
        {!quick && (
          <SignAction label="Skip" name="Skip the opening" onClick={() => skip.current()} />
        )}
      </div>
    </div>
  );
}
