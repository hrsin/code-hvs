import { useEffect, useRef } from 'react';
import { experience } from '@core/city/content';
import { css, hash, mix, readColors } from '@core/city/about/shared/color';
import './Roles.css';

const TURN = 190; // px of height for one full turn
const still = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * The roles, newest first, hung on a strand of the helix: a bead for each, and the one being read is the marked one.
 * The strand turns with the scroll and rests when the page does.
 */
export function Roles() {
  const list = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = list.current!;
    const cv = canvas.current!;
    const ctx = cv.getContext('2d')!;
    const page = el.closest<HTMLElement>('.about')!;
    const items = [...el.querySelectorAll('li')];
    const c = readColors(el, {
      quiet: '--grain-quiet',
      deep: '--grain-deep',
      body: '--grain',
      lit: '--grain-lit',
      mark: '--mark',
    });
    let w = 0;
    let h = 0;
    let beads: number[] = [];
    let raf = 0;

    const draw = () => {
      raf = 0;
      const box = el.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) return;
      const reading = innerHeight * 0.45 - box.top;
      const active = beads.reduce((best, y, i) => (y <= reading ? i : best), 0);
      items.forEach((li, i) => li.toggleAttribute('data-active', i === active));

      const spin = still.matches ? 0.6 : page.scrollTop * 0.006;
      const R = w * 0.3;
      const at = (y: number, side: number) => {
        const a = (y / TURN) * Math.PI * 2 + spin + side * Math.PI;
        return { x: w / 2 + Math.cos(a) * R, z: Math.sin(a) };
      };
      ctx.clearRect(0, 0, w, h);
      const grain = (x: number, y: number, z: number, size: number, seed: number) => {
        const near = (z + 1) / 2;
        ctx.fillStyle = css(
          mix(
            mix(c.quiet, c.deep, near),
            mix(c.body, c.lit, seed > 0.93 ? 0.8 : 0),
            near * (0.45 + 0.55 * seed),
          ),
          0.35 + 0.65 * near,
        );
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
      };
      for (let y = 0; y < h; y += 1.1) {
        const fade = Math.min(1, y / 40, (h - y) / 40); // the ends thin out
        for (const side of [0, 1]) {
          for (let k = 0; k < 2; k++) {
            const seed = hash(y * 10, side, k);
            if (seed > fade) continue;
            const p = at(y, side);
            grain(
              p.x + (hash(y * 10, side, k + 5) - 0.5) * 7,
              y + (seed - 0.5) * 3,
              p.z,
              1 + hash(y * 10, side, k + 9) * 0.9,
              seed,
            );
          }
        }
      }
      for (let y = 24; y < h - 24; y += 19) {
        const a = at(y, 0);
        const b = at(y, 1);
        for (let t = 0.08; t < 0.94; t += 0.05)
          grain(
            a.x + (b.x - a.x) * t,
            y + (hash(y, t * 100) - 0.5) * 2,
            a.z + (b.z - a.z) * t - 0.3,
            1.1,
            hash(y, t * 100, 3) * 0.7,
          );
      }
      beads.forEach((y, i) => {
        const x = w / 2;
        const on = i === active;
        const color = on ? c.mark : c.lit;
        const halo = ctx.createRadialGradient(x, y, 0, x, y, 22);
        halo.addColorStop(0, css(on ? c.mark : c.body, 0.35));
        halo.addColorStop(1, css(on ? c.mark : c.body, 0));
        ctx.fillStyle = halo;
        ctx.fillRect(x - 22, y - 22, 44, 44);
        for (let k = 0; k < 70; k++) {
          const a = hash(i, k) * Math.PI * 2;
          const d = Math.sqrt(hash(i, k, 2)) * 7;
          ctx.fillStyle = css(mix(c.body, color, 0.55 + 0.45 * hash(i, k, 4)));
          ctx.fillRect(x + Math.cos(a) * d - 0.8, y + Math.sin(a) * d - 0.8, 1.7, 1.7);
        }
      });
    };
    const ask = () => {
      raf ||= requestAnimationFrame(draw);
    };
    const resize = new ResizeObserver(() => {
      w = cv.clientWidth;
      h = cv.clientHeight;
      const dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      beads = items.map((li) => {
        const title = li.querySelector('h3')!;
        return li.offsetTop + title.offsetTop + 15;
      });
      ask();
    });
    resize.observe(el);
    page.addEventListener('scroll', ask, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      page.removeEventListener('scroll', ask);
    };
  }, []);

  return (
    <div ref={list} className="roles">
      <canvas ref={canvas} aria-hidden="true" />
      <ol>
        {experience.map((r) => (
          <li key={r.anchor} id={r.anchor}>
            <h3>{r.title}</h3>
            <p className="roles__where">
              {r.org}, <span>{r.when.replace(' — ', ' to ')}</span>
            </p>
            <p>{r.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
