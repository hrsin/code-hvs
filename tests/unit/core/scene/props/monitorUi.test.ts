import { describe, expect, it } from 'vitest';
import {
  CAN_IDS,
  createCanLog,
  drawCells,
  drawMain,
  type MonitorColors,
} from '@core/scene/props/monitorUi';

const C: MonitorColors = { bg: 'bg', text: 'text', dim: 'dim', accent: 'accent', warn: 'warn' };

/** A 2D context that records what was filled, with the fillStyle in force at the time. */
function recorder() {
  const rects: { style: string; x: number; y: number; w: number; h: number }[] = [];
  const texts: { style: string; text: string }[] = [];
  const g = {
    fillStyle: '',
    font: '',
    fillRect(x: number, y: number, w: number, h: number) {
      rects.push({ style: g.fillStyle, x, y, w, h });
    },
    fillText(text: string) {
      texts.push({ style: g.fillStyle, text });
    },
  };
  return { g: g as unknown as CanvasRenderingContext2D, rects, texts };
}

const LINE = /^ *\d+\.\d{3} {2}0x([0-9A-F]{3}) \[8\]( [0-9A-F]{2}){8}$/;

describe('createCanLog', () => {
  it('starts with 14 well-formed frames from the known IDs, with rising timestamps', () => {
    const lines = createCanLog().lines();
    expect(lines).toHaveLength(14);
    const ids = CAN_IDS.map((id) => id.toString(16).toUpperCase().padStart(3, '0'));
    const stamps = lines.map((l) => {
      const m = LINE.exec(l);
      expect(m, l).not.toBeNull();
      expect(ids).toContain(m![1]);
      return parseFloat(l);
    });
    for (let i = 1; i < stamps.length; i++) expect(stamps[i]).toBeGreaterThan(stamps[i - 1]!);
  });

  it('is deterministic per seed', () => {
    expect(createCanLog(3).lines()).toEqual(createCanLog(3).lines());
    expect(createCanLog(3).lines()).not.toEqual(createCanLog(4).lines());
  });

  it('step() scrolls: drops the oldest frame, appends a newer one, keeps 14', () => {
    const log = createCanLog();
    const before = [...log.lines()];
    log.step();
    const after = log.lines();
    expect(after).toHaveLength(14);
    expect(after.slice(0, 13)).toEqual(before.slice(1));
    expect(parseFloat(after[13]!)).toBeGreaterThan(parseFloat(before[13]!));
  });
});

describe('drawMain', () => {
  it('clears to bg, highlights 0x1A3 frames and draws the cursor only when blinking', () => {
    const log = ['   1.000  0x1A3 [8] 00', '   2.000  0x0C0 [8] 00'];
    const on = recorder();
    drawMain(on.g, 400, 300, log, C, true);
    expect(on.rects[0]).toEqual({ style: 'bg', x: 0, y: 0, w: 400, h: 300 });
    expect(on.texts.find((t) => t.text === log[0])!.style).toBe('accent');
    expect(on.texts.find((t) => t.text === log[1])!.style).toBe('text');

    const off = recorder();
    drawMain(off.g, 400, 300, log, C, false);
    expect(on.rects.length - off.rects.length).toBe(1);
    expect(on.rects.at(-1)!.style).toBe('accent');
  });
});

describe('drawCells', () => {
  it('maps 3.0–4.2 V to bar height, clamps outside it, and warns above 4.12 V', () => {
    const { g, rects } = recorder();
    const h = 100; // bars span y 28 … 82
    drawCells(g, 220, h, [2.5, 3.6, 4.15, 5], C);
    const bars = rects.slice(1); // after the background
    expect(bars.map((b) => b.h)).toEqual([0, 27, 51.75, 54].map((v) => expect.closeTo(v, 6)));
    expect(bars.map((b) => b.style)).toEqual(['accent', 'accent', 'warn', 'warn']);
    for (const b of bars) expect(b.y + b.h).toBeCloseTo(82, 6); // bars grow up from one baseline
  });
});
