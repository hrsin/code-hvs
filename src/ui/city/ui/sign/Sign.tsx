import type { CSSProperties, HTMLAttributes, Ref } from 'react';
import './sign.css';

type Props = HTMLAttributes<HTMLDivElement> & {
  /** the colour of its lines and accents; gold without it */
  tone?: string | undefined;
  ref?: Ref<HTMLDivElement>;
};

/** A plate made like the city's own signs (ADR-099): smoked glass, two thin lines, two cut corners. */
export function Sign({ tone, className = '', style, children, ...rest }: Props) {
  return (
    <div
      className={`sign ${className}`}
      style={tone ? ({ '--tone': tone, ...style } as CSSProperties) : style}
      {...rest}
    >
      {children}
    </div>
  );
}
