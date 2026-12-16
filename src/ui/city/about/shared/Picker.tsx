import { useState } from 'react';
import './Picker.css';

interface Props {
  /** what is being chosen, for screen readers */
  label: string;
  titles: string[];
  value: number;
  onPick: (i: number) => void;
}

/** A thin bar with a segment for each choice, and a line under it that names the one in question. */
export function Picker({ label, titles, value, onPick }: Props) {
  const [pointedAt, setPointedAt] = useState<number | null>(null);
  const named = pointedAt ?? value;
  return (
    <div className="picker" role="group" aria-label={label}>
      {titles.map((title, i) => (
        <button
          key={title}
          type="button"
          aria-label={title}
          aria-pressed={i === value}
          onClick={() => onPick(i)}
          onPointerEnter={(e) => e.pointerType === 'mouse' && setPointedAt(i)}
          onPointerLeave={() => setPointedAt(null)}
          onFocus={(e) => e.currentTarget.matches(':focus-visible') && setPointedAt(i)}
          onBlur={() => setPointedAt(null)}
        />
      ))}
      <span className="picker__named" data-chosen={named === value || undefined} aria-hidden="true">
        {titles[named]}
      </span>
    </div>
  );
}
