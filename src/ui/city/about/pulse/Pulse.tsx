import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { css, hash, mix, readColors } from '@core/city/about/shared/color';
import { Picker } from '../shared/Picker';
import type { Activity, Day } from '@core/city/about/pulse/activity';
import './Pulse.css';
import { media } from '@core/city/media';

const still = media('(prefers-reduced-motion: reduce)');
const HEAD = 20; // room for the month names
const GAP = 14; // between the two half years

interface Grid {
  width: number;
  pitch: number;
  blocks: 1 | 2;
  days: Day[];
}

/** The year in grains: a cluster for every day, denser and brighter the busier it was. The chosen month is the marked one. */
export function Pulse({ activity }: { activity: Activity }) {
  const {
    categories: CATEGORIES,
    months: MONTHS,
    layDays,
    monthNumbers,
    strengths,
    amount,
    dayText,
  } = activity;
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [cat, setCat] = useState(0);
  const [month, setMonth] = useState(11);
  const [day, setDay] = useState<number | null>(null); // index in grid.days: pointed at, or reached with the keys
  const [grid, setGrid] = useState<Grid | null>(null);
  const category = CATEGORIES[cat];
  const all = useMemo(() => layDays(1), [layDays]);
  const numbers = useMemo(() => monthNumbers(all, month, category), [all, month, category]);

  // a narrow box shows two half years, so the days stay large enough to see and to touch
  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => {
      const width = el.clientWidth;
      const blocks = width < 520 ? 2 : 1;
      const days = layDays(blocks);
      setGrid({ width, blocks, days, pitch: width / (Math.max(...days.map((d) => d.week)) + 1) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [layDays]);

  const place = (g: Grid, d: Day) => ({
    x: d.week * g.pitch,
    y: HEAD + d.weekday * g.pitch + (g.blocks === 2 && d.month > 5 ? 7 * g.pitch + GAP + HEAD : 0),
  });
  const height = grid ? (HEAD + 7 * grid.pitch) * grid.blocks + (grid.blocks - 1) * GAP : 0;

  // how far each month is lit; it outlives the drawing effect, so a change of month eases from where it was
  const lit = useRef<number[]>(MONTHS.map((_, k) => (k === 11 ? 1 : 0)));
  useEffect(() => {
    if (!grid) return;
    const cv = canvas.current!;
    const ctx = cv.getContext('2d')!;
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(grid.width * dpr);
    cv.height = Math.round(height * dpr);
    const c = readColors(cv, {
      quiet: '--grain-quiet',
      deep: '--grain-deep',
      body: '--grain',
      lit: '--grain-lit',
      mark: '--mark',
      ink: '--paper',
    });
    const force = strengths(grid.days, category);
    const n = grid.pitch >= 9 ? 3 : 2;
    const step = (grid.pitch * 0.84) / n;
    const names = MONTHS.map((m, k) => ({
      ...m,
      ...place(
        grid,
        grid.days.find((d) => d.month === k && d.weekday === 0) ??
          grid.days.find((d) => d.month === k)!,
      ),
    }));
    const font = `500 12px ${getComputedStyle(cv).fontFamily}`;

    let raf = 0;
    let before = performance.now();
    const draw = (now: number) => {
      const ease = still.matches ? 1 : 1 - Math.exp(-Math.min(0.05, (now - before) / 1000) * 9);
      before = now;
      lit.current = lit.current.map((v, k) => v + ((k === month ? 1 : 0) - v) * ease);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, grid.width, height);
      ctx.font = font;
      ctx.textBaseline = 'top';
      names.forEach((m, k) => {
        ctx.fillStyle = css(mix(c.ink, c.mark, lit.current[k]), 0.72 + 0.28 * lit.current[k]);
        ctx.fillText(m.short, m.x, m.y - ((m.y - HEAD) % (7 * grid.pitch + GAP + HEAD)) - HEAD);
      });
      grid.days.forEach((d, i) => {
        const { x, y } = place(grid, d);
        const on = lit.current[d.month];
        const v = force[i];
        // light runs along the year, as it does up the helix
        const run = still.matches
          ? 0
          : (0.5 + 0.5 * Math.sin(x * 0.012 - now * 0.0011)) ** 8 * 0.45;
        const busy = mix(
          mix(c.deep, c.body, Math.min(1, 0.45 + v * 1.2)),
          c.lit,
          Math.max(v * v * 0.6, run),
        );
        const bright = css(mix(busy, c.mark, on * 0.9), 0.8 + 0.2 * Math.max(on, v));
        const dim = css(mix(c.quiet, c.deep, on), 0.5 + 0.4 * on);
        for (let j = 0; j < n * n; j++) {
          const seed = hash(i, j);
          const full = v > 0 && (j === i % (n * n) || seed < 0.3 + v * 0.8);
          ctx.fillStyle = full ? bright : dim;
          ctx.beginPath();
          ctx.arc(
            x + step * ((j % n) + 0.5),
            y + step * (Math.floor(j / n) + 0.5),
            step * (full ? 0.36 + 0.12 * hash(i, j, 2) : 0.22),
            0,
            7,
          );
          ctx.fill();
        }
      });
      if (day !== null && grid.days[day]) {
        const { x, y } = place(grid, grid.days[day]);
        ctx.strokeStyle = css(c.ink);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x - 1, y - 1, step * n + 2, step * n + 2);
      }
      const settled = lit.current.every((v, k) => Math.abs(v - (k === month ? 1 : 0)) < 0.003);
      if (!still.matches || !settled) raf = requestAnimationFrame(draw);
    };
    // it draws only while it is on screen
    const seen = new IntersectionObserver((entries) => {
      cancelAnimationFrame(raf);
      if (!entries.at(-1)!.isIntersecting) return;
      before = performance.now();
      raf = requestAnimationFrame(draw);
    });
    seen.observe(cv);
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
    };
  }, [grid, height, category, month, day]);

  const dayAt = (e: PointerEvent) => {
    if (!grid) return null;
    const r = canvas.current!.getBoundingClientRect();
    const i = grid.days.findIndex((d) => {
      const p = place(grid, d);
      const x = e.clientX - r.left - p.x;
      const y = e.clientY - r.top - p.y;
      return x >= 0 && x < grid.pitch && y >= 0 && y < grid.pitch;
    });
    return i < 0 ? null : i;
  };
  const onKey = (e: KeyboardEvent) => {
    if (!grid) return;
    const move = { ArrowRight: 7, ArrowLeft: -7, ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    const from = day ?? grid.days.findIndex((d) => d.month === month);
    const to = Math.min(grid.days.length - 1, Math.max(0, day === null ? from : from + move));
    setDay(to);
    setMonth(grid.days[to].month);
  };

  return (
    <div className="pulse">
      {CATEGORIES.length > 1 && (
        <div className="pulse__kinds">
          <Picker
            label="Kind of activity"
            titles={CATEGORIES.map((c) => c.name)}
            value={cat}
            onPick={setCat}
          />
        </div>
      )}
      <div ref={box} className="pulse__days">
        <canvas
          ref={canvas}
          style={grid ? { height } : undefined}
          tabIndex={0}
          role="img"
          aria-label={`${category.name} by day. Arrow keys move between days.`}
          onPointerMove={(e) => setDay(dayAt(e))}
          onPointerLeave={() => setDay(null)}
          onClick={(e) => {
            const i = dayAt(e as unknown as PointerEvent);
            if (grid && i !== null) setMonth(grid.days[i].month);
          }}
          onKeyDown={onKey}
          onBlur={() => setDay(null)}
        />
      </div>
      <Picker label="Month" titles={MONTHS.map((m) => m.long)} value={month} onPick={setMonth} />
      <div className="pulse__numbers">
        <p className="pulse__total">
          {amount(numbers.total, category)}
          {numbers.soFar && ' so far'}
        </p>
        <p>
          {numbers.active} active {numbers.active === 1 ? 'day' : 'days'} out of {numbers.days}.
          {numbers.busiest && ` Busiest: ${numbers.busiest}.`}
        </p>
        {numbers.split.length > 0 && (
          <p>{numbers.split.map((s) => `${s.name} ${Math.round(s.v)} h`).join(', ')}.</p>
        )}
        <p className="pulse__day" aria-live="polite">
          {day !== null && grid?.days[day] ? dayText(grid.days[day].t, category) : ''}
        </p>
      </div>
    </div>
  );
}
