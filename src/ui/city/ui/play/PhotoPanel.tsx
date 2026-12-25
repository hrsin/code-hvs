import { useCallback, useEffect, useState } from 'react';
import type { EngineHandle, Lens } from '@core/city/engine/Engine';
import { DIALS, fromSlider, pictureName, reading, toSlider } from '@core/city/lens';
import { currentMood } from '../theme';
import { usePlayFrame } from './store';

type Saving = 'idle' | 'busy' | 'saved' | 'failed';
const SAVE: Record<Saving, string> = {
  idle: 'Save picture',
  busy: 'Developing…',
  saved: 'Saved',
  failed: 'Could not save',
};

/** The camera's dials. H hides them, and everything else on the page, for a clean look at the picture. */
export function PhotoPanel({
  engine,
  touch,
  first,
}: {
  engine: EngineHandle;
  touch: boolean;
  first: Lens | undefined;
}) {
  const [lens, setLens] = useState(first);
  const [saving, setSaving] = useState<Saving>('idle');
  usePlayFrame((i) => i.lens && setLens(i.lens));

  const bare = useCallback((on: boolean) => {
    document.documentElement.toggleAttribute('data-bare', on);
  }, []);
  useEffect(() => {
    const hidden = () => document.documentElement.hasAttribute('data-bare');
    const key = (e: KeyboardEvent) => {
      if (e.code === 'KeyH' && !e.ctrlKey && !e.metaKey && !e.altKey) bare(!hidden());
    };
    const tap = () => touch && hidden() && bare(false);
    addEventListener('keydown', key);
    addEventListener('pointerdown', tap, true);
    return () => {
      removeEventListener('keydown', key);
      removeEventListener('pointerdown', tap, true);
      bare(false);
    };
  }, [bare, touch]);

  const save = async () => {
    setSaving('busy');
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(await engine.lens.save());
      a.download = pictureName(currentMood(), new Date());
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000); // the browser is still reading it
      setSaving('saved');
    } catch {
      setSaving('failed');
    }
    setTimeout(() => setSaving('idle'), 1400);
  };

  return (
    <div className="play play--photo sign" role="group" aria-label="Photo mode" data-ui>
      {lens &&
        DIALS.map((d) => (
          <label key={d.key} className="play__dial">
            <span>{d.name}</span>
            <input
              type="range"
              min={toSlider(d, d.low)}
              max={toSlider(d, d.high)}
              step={d.step}
              // the weather there is stands in the middle, so it can be turned either way
              value={toSlider(d, lens[d.key] ?? 0.5)}
              aria-valuetext={reading(d, lens)}
              onChange={(e) => engine.lens.set({ [d.key]: fromSlider(d, +e.target.value) })}
            />
            <output>{reading(d, lens)}</output>
          </label>
        ))}
      <label className="play__tick">
        <input
          type="checkbox"
          checked={lens?.hold ?? true}
          onChange={(e) => engine.lens.set({ hold: e.target.checked })}
        />
        <span>Hold the moment</span>
      </label>
      <p className="play__note">
        {touch
          ? 'Drag to look. Pinch to move. Tap to focus.'
          : 'Drag to look, W A S D Q E to move, Shift for faster, wheel for the lens, click to focus.'}
      </p>
      <div className="play__row">
        <button
          type="button"
          className="chip is-main"
          disabled={saving !== 'idle'}
          onClick={() => void save()}
        >
          {SAVE[saving]}
        </button>
        <button type="button" className="chip" onClick={() => bare(true)}>
          Hide{!touch && ' (H)'}
        </button>
        <button type="button" className="chip" onClick={() => engine.leave()}>
          Done{!touch && ' (Esc)'}
        </button>
      </div>
    </div>
  );
}
