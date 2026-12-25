import type { CSSProperties, ReactNode, Ref } from 'react';
import { follow, plainClick } from '../pages';
import { useEngine } from '../scene';
import './sign.css';

type Props = {
  label: ReactNode;
  /** the accessible name, where it says more than `label`; it contains it */
  name?: string;
  tone?: string;
  /** only an underline, for the lesser of two ways on */
  quiet?: boolean;
  /** an arrow to the left before the words */
  back?: boolean;
  className?: string;
} & (
  | {
      /** one of the site's own addresses */
      href: string;
      /** as it is followed */
      onGo?: () => void;
    }
  | {
      onClick(): void;
      disabled?: boolean;
      busy?: boolean;
      pressed?: boolean;
      ref?: Ref<HTMLButtonElement>;
    }
);

/** The site's button, an enamel sign: a real link to one of the site's pages, or a button that does something. */
export function SignAction({
  label,
  name,
  tone,
  quiet = false,
  back = false,
  className = '',
  ...way
}: Props) {
  const engine = useEngine();
  const look = {
    className: `sign-action ${quiet ? 'sign-action--quiet' : ''} ${className}`,
    'aria-label': name,
    style: tone ? ({ '--tone': tone } as CSSProperties) : undefined,
  };
  const words = back ? (
    <>
      <svg className="sign-action__arrow" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M15 5l-7 7 7 7" />
      </svg>
      {label}
    </>
  ) : (
    label
  );
  if ('href' in way)
    return (
      <a
        {...look}
        href={way.href}
        onClick={(e) => {
          if (!plainClick(e)) return;
          e.preventDefault();
          way.onGo?.();
          follow(way.href, engine);
        }}
      >
        {words}
      </a>
    );
  return (
    <button
      {...look}
      ref={way.ref}
      type="button"
      disabled={way.disabled}
      aria-disabled={way.busy || undefined}
      aria-pressed={way.pressed}
      onClick={() => !way.busy && way.onClick()}
    >
      {words}
    </button>
  );
}
