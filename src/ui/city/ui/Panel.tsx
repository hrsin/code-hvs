import { forwardRef, useState, type ReactNode, type Ref } from 'react';
import { Print, Typed } from '../type/Words';
import { Arrived, useArrived } from '../type/effects';
import { useEngine, useFlat, useSceneFrame } from './scene';
import { Sign } from './sign/Sign';
import { useWide } from './useWide';

// What the five sections (Sections.tsx, ContactPanel.tsx) are made of.

/** Does the city itself show the words of the slim sections? It runs, and there is room for all its signs. */
export const useSlim = () => {
  const wide = useWide();
  return useEngine() !== null && wide;
};

type PanelProps = {
  /** the section's place in SECTION_IDS */
  at: number;
  id: string;
  label: string;
  side?: 'left' | 'right' | 'hero';
  /** false holds the words back */
  ready?: boolean;
  /** only a strip while the city runs, which shows the rest itself */
  slim?: boolean;
  children: ReactNode;
};

export const Panel = forwardRef<HTMLElement, PanelProps>(function Panel(
  { at, id, side = 'left', label, ready = true, slim = false, children },
  ref,
) {
  const flat = useFlat();
  const small = useSlim() && slim;
  const [here, setHere] = useState(false);
  useSceneFrame((f) => {
    const o = f.opacities[at];
    if (!here && o > 0.5) setHere(true);
    else if (here && o < 0.01) setHere(false);
  });
  return (
    <section
      ref={ref}
      id={id}
      className={`panel panel--${side} ${small ? 'panel--slim' : ''}`}
      aria-label={label}
    >
      <Arrived.Provider value={(flat || here) && ready}>{children}</Arrived.Provider>
    </section>
  );
});

/** The heading where the city itself says it, larger: only for those who cannot see it. */
export const Quiet = ({ title }: { title: string }) => <h2 className="visually-hidden">{title}</h2>;

/** The section's number and its large heading, which stand on the city above the plate. */
export function Head({ index, label, title }: { index: string; label: string; title: string }) {
  const on = useArrived();
  return (
    <header className="panel__head">
      <p className="eyebrow">
        <span className="eyebrow__index">{index}</span>
        <span className="eyebrow__rule" />
        <Typed text={label} play={on} pace={38} />
      </p>
      <h2 className="panel__title">
        <Print text={title} play={on} delay={120} />
      </h2>
    </header>
  );
}

/** The section's plate. What is long scrolls inside it; the way on (`action`) stays in sight below. */
export function Plate({
  children,
  action,
  region,
  className = '',
  hidden,
  ref,
}: {
  children: ReactNode;
  action?: ReactNode;
  /** names what scrolls when nothing in it takes the focus, so that the keyboard can reach it */
  region?: string;
  className?: string;
  hidden?: boolean;
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <Sign ref={ref} className={`panel__sign ${className}`} hidden={hidden} data-ui>
      {/* data-scrolls: the wheel moves what is longer than its window, and the city only elsewhere */}
      <div
        className="panel__glass"
        data-scrolls
        {...(region ? { role: 'region', 'aria-label': region, tabIndex: 0 } : {})}
      >
        {children}
      </div>
      {action && <div className="panel__action">{action}</div>}
    </Sign>
  );
}
