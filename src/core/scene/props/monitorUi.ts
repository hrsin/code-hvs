/**
 * Live monitor UIs for the workstation (Brief §4: CAN bus data, BMS cell graphs, code), drawn
 * into small CanvasTextures. Pure drawing + state; the prop decides when to tick (≤ 10 fps).
 * All data shown is synthetic decoration: random frames and voltages, never resume claims.
 */
import { createRng, range } from '@core/utils/random';
import { FONT_MONO } from '../world/canvas';

export interface MonitorColors {
  bg: string;
  text: string;
  dim: string;
  accent: string;
  warn: string;
}

export const CAN_IDS = [0x1a3, 0x0c0, 0x2f1, 0x110, 0x3a0, 0x0a5, 0x1f8];

/** Rolling CAN log: `0x1A3 [8] 3F 00 12 …` lines with a millisecond timestamp. */
export function createCanLog(seed = 7) {
  const rng = createRng(seed);
  const lines: string[] = [];
  let t = 1203.512;
  const next = () => {
    t += range(rng, 0.8, 4.2);
    const id = CAN_IDS[Math.floor(rng() * CAN_IDS.length)]!;
    const dlc = 8;
    const bytes = Array.from({ length: dlc }, () =>
      Math.floor(rng() * 256)
        .toString(16)
        .toUpperCase()
        .padStart(2, '0'),
    ).join(' ');
    return `${t.toFixed(3).padStart(9)}  0x${id.toString(16).toUpperCase().padStart(3, '0')} [${dlc}] ${bytes}`;
  };
  for (let i = 0; i < 14; i++) lines.push(next());
  return {
    lines: () => lines,
    step() {
      lines.shift();
      lines.push(next());
    },
  };
}

const CODE = [
  'void can_rx_isr(void) {',
  '  frame_t f = can_read(CAN1);',
  '  if (f.id == 0x1A3)',
  '    cells_update(&f);',
  '  ring_push(&rx_log, &f);',
  '}',
  '',
  'static void balance(void) {',
  '  for (int i = 0; i < N; i++)',
  '    if (v[i] > v_min + DV)',
  '      bleed_on(i);',
  '}',
];

export function drawMain(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  log: readonly string[],
  c: MonitorColors,
  blink: boolean,
): void {
  g.fillStyle = c.bg;
  g.fillRect(0, 0, w, h);
  const split = Math.round(w * 0.56);
  g.fillStyle = c.dim;
  g.fillRect(split, 10, 1, h - 20);
  g.font = `600 13px ${FONT_MONO}`;
  g.fillStyle = c.accent;
  g.fillText('CAN1 · RX', 12, 20);
  g.fillText('ecu/can_rx.c', split + 12, 20);
  g.font = `500 11px ${FONT_MONO}`;
  log.forEach((line, i) => {
    g.fillStyle = line.includes('0x1A3') ? c.accent : c.text;
    g.fillText(line, 12, 40 + i * 15, split - 20);
  });
  CODE.forEach((line, i) => {
    g.fillStyle = c.dim;
    g.fillText(String(i + 1).padStart(2), split + 10, 40 + i * 16);
    g.fillStyle = line.startsWith('  ') ? c.text : c.accent;
    g.fillText(line, split + 34, 40 + i * 16, w - split - 40);
  });
  if (blink) {
    g.fillStyle = c.accent;
    g.fillRect(split + 34, 40 + CODE.length * 16 - 10, 7, 12);
  }
}

/** Cell-voltage bars; `v` in volts per cell. */
export function drawCells(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  v: readonly number[],
  c: MonitorColors,
): void {
  g.fillStyle = c.bg;
  g.fillRect(0, 0, w, h);
  g.font = `600 12px ${FONT_MONO}`;
  g.fillStyle = c.accent;
  g.fillText('BMS · CELL V', 10, 18);
  const top = 28;
  const bottom = h - 18;
  const bw = (w - 20) / v.length;
  v.forEach((volts, i) => {
    const f = Math.min(1, Math.max(0, (volts - 3.0) / 1.2));
    const bh = (bottom - top) * f;
    g.fillStyle = volts > 4.12 ? c.warn : c.accent;
    g.fillRect(10 + i * bw + 2, bottom - bh, bw - 4, bh);
  });
  g.fillStyle = c.dim;
  g.font = `500 10px ${FONT_MONO}`;
  g.fillText('3.0', 10, h - 5);
  g.fillText('4.2', w - 30, h - 5);
}
