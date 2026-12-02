/**
 * sound: a short Web Audio "blip" on click and/or hover. **Off by default** (Brief §6): it plays
 * only after the visitor turns sound on, which is stored in localStorage (every access wrapped,
 * since storage can throw in private mode). The AudioContext is created lazily on the first
 * permitted blip, i.e. inside a user gesture. Opts: on 'click' | 'hover' | 'both' (default 'click'),
 * freq Hz (default 660).
 */
import { durMs } from '@design/generated/tokens';
import { num, oneOf } from './opts';
import type { Cleanup } from './types';

export const name = 'sound';
export const SOUND_STORAGE_KEY = 'hvs:sound';
export const SOUND_CHANGE_EVENT = 'hvs:sound-change';
const TRIGGERS = ['click', 'hover', 'both'] as const;

export interface SoundOpts {
  on: (typeof TRIGGERS)[number];
  freq: number;
}

let memoryFallback = false;

export function isSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_STORAGE_KEY) === 'on';
  } catch {
    return memoryFallback;
  }
}

/** Global mute toggle. Notifies listeners (e.g. a nav sound button) via a document event. */
export function setSoundEnabled(on: boolean): void {
  memoryFallback = on;
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    // Storage blocked: keep the in-memory value for this page view.
  }
  document.dispatchEvent(new CustomEvent(SOUND_CHANGE_EVENT, { detail: { on } }));
}

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor =
    typeof window !== 'undefined'
      ? (window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
      : undefined;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    return null;
  }
  return ctx;
}

/** Play one blip if sound is enabled. Safe to call anywhere; never throws. */
export function blip(freq = 660): void {
  if (!isSoundEnabled()) return;
  const ac = audio();
  if (!ac) return;
  try {
    if (ac.state === 'suspended') void ac.resume();
    const t = ac.currentTime;
    const len = durMs.instant / 1000;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.05, t + len * 0.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + len);
  } catch {
    // Audio is decoration; failures are ignored.
  }
}

/** Test helper: drop the shared AudioContext. */
export function resetSoundForTests(): void {
  ctx = null;
  memoryFallback = false;
}

export function attach(el: HTMLElement, opts: Partial<SoundOpts> = {}): Cleanup {
  const on = oneOf(opts.on, TRIGGERS, 'click');
  const freq = num(opts.freq, 660, 40, 4000);
  const play = () => blip(freq);
  const click = on !== 'hover';
  const hover = on !== 'click';
  if (click) el.addEventListener('click', play);
  if (hover) el.addEventListener('pointerenter', play);
  return () => {
    el.removeEventListener('click', play);
    el.removeEventListener('pointerenter', play);
  };
}
