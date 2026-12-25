import type { CSSProperties } from 'react';
import { follow, plainClick } from '../pages';
import { useEngine } from '../scene';
import './sign.css';

type Props = {
  label: string;
  /** the accessible name, where it says more than `label`; it contains it */
  name?: string;
  tone?: string;
  /** only an underline, for the lesser of two ways on */
  quiet?: boolean;
} & (
  | {
      /** one of the site's own addresses */
      href: string;
    }
  | { onClick(): void; disabled?: boolean; busy?: boolean }
);

/** The home page's button, an enamel sign: a real link to one of the site's pages, or a button that does something. */
export function SignAction({ label, name, tone, quiet = false, ...way }: Props) {
  const engine = useEngine();
  const look = {
    className: `sign-action ${quiet ? 'sign-action--quiet' : ''}`,
    'aria-label': name,
    style: tone ? ({ '--tone': tone } as CSSProperties) : undefined,
  };
  if ('href' in way)
    return (
      <a
        {...look}
        href={way.href}
        onClick={(e) => {
          if (!plainClick(e)) return;
          e.preventDefault();
          follow(way.href, engine);
        }}
      >
        {label}
      </a>
    );
  return (
    <button
      {...look}
      type="button"
      disabled={way.disabled}
      aria-disabled={way.busy || undefined}
      onClick={() => !way.busy && way.onClick()}
    >
      {label}
    </button>
  );
}
