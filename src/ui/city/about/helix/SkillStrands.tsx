import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { readColors, type RGB } from '@core/city/about/shared/color';
import { css } from '@core/city/halcyon/city/marks/billboard-plan';
import { SKILL_HUES } from '@core/city/halcyon/city/marks/skill-hues';
import { Picker } from '../shared/Picker';
import type { SkillGroup } from '@core/city/about/helix/content';
import {
  createCanvas2D,
  createWebGL,
  type Look,
  type Renderer,
} from '@core/city/about/helix/renderer';
import { Scene } from '@core/city/about/helix/scene';
import { layStrands, RADIUS } from '@core/city/about/helix/strands';
import './SkillStrands.css';

export interface SkillStrandsProps {
  /** Keep the same array between renders: a new one rebuilds the helix. */
  groups: SkillGroup[];
  /** Names the component for screen readers. */
  label?: string;
  /** Skip WebGL. */
  canvas2d?: boolean;
}

/** Each category in its colour on the city's tree. */
const TONES = SKILL_HUES.map(css);
const PICKER = 52; // room under the helix for the category picker, in pixels

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Fills its parent and draws nothing behind itself. */
export function SkillStrands({ groups, label = 'Skills', canvas2d = false }: SkillStrandsProps) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const names = useRef<HTMLUListElement>(null);
  const scene = useRef<Scene>(null);
  const [category, setCategory] = useState(-1);

  const show = (i: number) => {
    scene.current?.show(i);
    setCategory(i);
  };

  useEffect(() => {
    const box = root.current!;
    const el = canvas.current!;
    const hit = stage.current!;
    const off = new AbortController();
    const { signal } = off;

    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const categories = groups.flatMap((g, i) => g.skills.map(() => i));
    // a small helix needs fewer grains
    const s = new Scene(layStrands(groups, clamp(box.clientHeight / 760, 0.35, 1)), categories);
    scene.current = s;
    setCategory(-1);
    const onStill = () => {
      s.calm = still.matches;
      if (s.calm) s.moved.fill(0);
    };
    onStill();
    if (!s.calm) s.scatter();
    still.addEventListener('change', onStill, { signal });

    const look: Look = {
      ...readColors(box, {
        quiet: '--grain-deep',
        body: '--grain',
        lit: '--grain-lit',
        mark: '--mark',
        back: '--plate-solid',
      }),
      marks: TONES.map((t) => t.match(/\d+/g)!.map(Number) as RGB),
    };
    const makeRenderer = (): Renderer =>
      (canvas2d ? null : createWebGL(el, s, look)) ?? createCanvas2D(el, look);
    let renderer = makeRenderer();
    let lost = false;

    const labels = [...names.current!.querySelectorAll<HTMLElement>('[data-skill]')];
    let widths = labels.map(() => 0);
    let boxWidth = 0;
    /** 1 when there is room to show the names at the back too, 0 when there is only room for the front. */
    let roomy = 1;
    const cursor = { x: -999, y: -999 };

    /** Width of the widest name, in ems. */
    const widest = () => {
      const ctx = document.createElement('canvas').getContext('2d')!;
      ctx.font = `500 100px ${getComputedStyle(box).fontFamily}`;
      return Math.max(...labels.map((name) => ctx.measureText(name.textContent).width)) / 100;
    };
    let ems = widest();

    /** Keep every name beside its bead, on the outer side of the helix. */
    const placeNames = () => {
      let nearest = -1;
      let best = -Infinity;
      const reach = s.view.scale * s.view.wide * RADIUS;
      const spread = s.chosen; // one category always has room
      const back = s.calm ? 0.65 : 0.3 * Math.max(roomy, spread);
      const from = 0.55 * (1 - Math.max(roomy, spread));
      labels.forEach((name, i) => {
        const bead = s.beads[i];
        if (bead.shown < 0.02) {
          name.style.visibility = 'hidden';
          return;
        }
        const p = s.beadAt(i);
        const depth = clamp((p.z + 0.75) / 1.4, 0, 1); // 0 at the back, 1 in front
        const size = 0.8 + 0.2 * depth;
        const width = widths[i] * size;
        const side = clamp((p.x - s.view.x) / (reach * 0.45), -1, 1);
        const gap = clamp(s.view.scale * 0.07, 7, 16);
        const x = clamp(
          p.x + width * (side * 0.5 - 0.5) + side * gap,
          4,
          Math.max(4, boxWidth - width - 4),
        );
        const y = p.y - (1 - Math.abs(side)) * (s.category < 0 ? 1 : 1.5) * gap; // above the bead as it passes the middle
        const near = clamp((depth - from) / (1 - from), 0, 1);
        name.style.visibility = 'visible';
        name.style.opacity = String(bead.shown * (back + (1 - back) * near * near));
        name.style.transform = `translate(${x}px, ${y}px) translateY(-50%) scale(${size})`;
        name.style.zIndex = String(Math.round(depth * 100));
        const slack = i === s.skill ? 22 : 8; // harder to lose than to find
        const over =
          cursor.x > Math.min(x, p.x) - slack &&
          cursor.x < Math.max(x + width, p.x) + slack &&
          cursor.y > y - slack - 5 &&
          cursor.y < p.y + slack + 5 &&
          depth > 0.3 &&
          bead.wanted;
        // stay with the one already lit, so it does not flicker between neighbours
        const score = p.z + (i === s.skill ? 1 : 0) - Math.abs(cursor.y - y) * 0.04;
        if (over && score > best) {
          best = score;
          nearest = i;
        }
      });
      if (nearest !== s.skill) {
        s.skill = nearest;
        labels.forEach((name, i) => name.toggleAttribute('data-lit', i === nearest));
      }
    };
    const draw = () => {
      if (!lost) renderer.draw(s);
      placeNames();
    };

    const resize = () => {
      // layout sizes, so a CSS transform on the component changes nothing here
      const width = box.clientWidth;
      const height = box.clientHeight;
      if (!width || !height) return;
      boxWidth = width;
      const { view, nameSize, spacing } = s.resize(width, height - PICKER, ems);
      roomy = clamp((spacing - 14) / 5, 0, 1);

      const radius = RADIUS * view.wide * view.scale;
      const tall = Math.min(height - PICKER, view.scale * 3.5);
      const set = (name: string, px: number) =>
        box.style.setProperty(name, `${Math.round(px * 10) / 10}px`);
      set('--name', nameSize);
      set('--chosen', clamp(view.scale * 0.105, 14, 24));
      set('--across', Math.min(width - 16, Math.max(168, radius * 2)));
      set('--hit', Math.min(width, (radius + ems * nameSize + 24) * 2));
      set('--top', view.y - tall / 2);
      set('--bottom', view.y + tall / 2);
      widths = labels.map((name) => name.offsetWidth);
      if (!lost) renderer.resize(width, height, Math.min(2, devicePixelRatio || 1));
      draw();
    };
    resize();
    void document.fonts.load(`500 16px ${getComputedStyle(box).fontFamily}`).then(() => {
      if (signal.aborted) return;
      ems = widest();
      resize();
    });
    const sizes = new ResizeObserver(resize);
    sizes.observe(box);
    // names grow when a category is chosen
    const growing = new ResizeObserver(() => {
      widths = labels.map((name) => name.offsetWidth);
    });
    for (const name of labels) growing.observe(name);

    const onLost = (e: Event) => {
      e.preventDefault();
      lost = true;
    };
    const onRestored = () => {
      lost = false;
      renderer = makeRenderer();
      resize();
    };
    el.addEventListener('webglcontextlost', onLost, { signal });
    el.addEventListener('webglcontextrestored', onRestored, { signal });

    let visible = true;
    const onScreen = new IntersectionObserver((entries) => {
      visible = entries.at(-1)!.isIntersecting;
    });
    onScreen.observe(box);

    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!visible || dt <= 0) return;
      // slow frames are split, so the springs stay steady
      const parts = Math.ceil(dt / 0.02);
      for (let i = 0; i < parts; i++) s.step(dt / parts);
      draw();
    };
    frame = requestAnimationFrame(loop);

    let movedAt = 0;
    const at = (e: PointerEvent) => {
      const seen = box.getBoundingClientRect();
      cursor.x = ((e.clientX - seen.left) / seen.width) * box.clientWidth;
      cursor.y = ((e.clientY - seen.top) / seen.height) * box.clientHeight;
      return [cursor.x, cursor.y] as const;
    };
    const leave = () => {
      cursor.x = cursor.y = -999;
      s.pointerLeave();
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || !e.isPrimary) return;
      hit.setPointerCapture(e.pointerId);
      movedAt = e.timeStamp;
      const p = at(e);
      s.pointerMove(...p, 1);
      s.pointerDown(...p);
    };
    const onMove = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      s.pointerMove(...at(e), (e.timeStamp - movedAt) / 1000);
      movedAt = e.timeStamp;
    };
    const onUp = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      if (s.pointerUp() && e.type === 'pointerup') s.burst(...at(e));
      if (e.pointerType !== 'mouse') leave();
    };
    hit.addEventListener('pointerdown', onDown, { signal });
    hit.addEventListener('pointermove', onMove, { signal });
    hit.addEventListener('pointerup', onUp, { signal });
    hit.addEventListener('pointercancel', onUp, { signal });
    hit.addEventListener('pointerleave', leave, { signal });

    return () => {
      off.abort();
      cancelAnimationFrame(frame);
      sizes.disconnect();
      growing.disconnect();
      onScreen.disconnect();
      renderer.dispose();
      scene.current = null;
    };
  }, [groups, canvas2d]);

  const onKey = (e: KeyboardEvent) => {
    const s = scene.current;
    if (!s || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowLeft') s.nudge(1.8, 0);
    else if (e.key === 'ArrowRight') s.nudge(-1.8, 0);
    else if (e.key === 'ArrowUp') s.nudge(0, 2.4);
    else if (e.key === 'ArrowDown') s.nudge(0, -2.4);
    else if (e.key === 'Escape') show(-1);
    else if (e.key === 'Enter') s.burst(s.view.x, s.view.y);
    else if (e.key === ' ') {
      if (!e.repeat) show(s.category + 1 < groups.length ? s.category + 1 : -1);
    } else return;
    e.preventDefault();
  };

  const titles = ['All skills', ...groups.map((g) => g.title)];

  return (
    <section
      ref={root}
      className="skill-strands"
      aria-label={label}
      data-chosen={category >= 0 || undefined}
      style={TONES[category] ? ({ '--mark': TONES[category] } as CSSProperties) : undefined}
    >
      <canvas ref={canvas} className="skill-strands__canvas" aria-hidden="true" />
      <div
        ref={stage}
        className="skill-strands__stage"
        tabIndex={0}
        role="group"
        aria-label="Helix of skills. Space shows the next category, Escape all of them. Arrows turn and stretch it, Enter scatters it."
        onKeyDown={onKey}
      />

      {/* every skill stays here as text; the script moves the names with the helix */}
      <ul ref={names} className="skill-strands__names" aria-label="All skills by category">
        {groups.map((g) => (
          <li key={g.title}>
            <span className="skill-strands__hidden">{g.title}</span>
            <ul>
              {g.skills.map((skill) => (
                <li key={skill.name} data-skill>
                  {skill.name}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>

      {/* as wide as the helix */}
      <div className="skill-strands__picker">
        <Picker
          label="Show a category"
          titles={titles}
          value={category + 1}
          onPick={(i) => show(i - 1)}
        />
      </div>
    </section>
  );
}
