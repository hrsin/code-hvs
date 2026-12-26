import {
  forwardRef,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { copy, identity } from '@core/city/content';
import { EDGE, panePlace, type Spot } from '@core/city/place';
import { hasFinePointer } from '@core/utils/media';
import { Headline } from '../type/Headline';
import { Scramble, type PrintHandle } from '../type/Words';
import { ContactForm, type FormSignals } from './ContactForm';
import { Panel, Plate, useSlim } from './Panel';
import { useFlat, useSceneFrame } from './scene';
import { Sign } from './sign/Sign';
import { SignAction } from './sign/SignAction';
import { pageView, usePlace } from './usePlace';

/** The address itself, for whoever would rather write from there. */
function Email() {
  const email = useRef<PrintHandle>(null);
  return (
    <a
      className="contact__email"
      href={`mailto:${identity.email}`}
      aria-label={identity.email}
      onPointerEnter={(e) => e.pointerType === 'mouse' && email.current?.again()}
      onFocus={(e) => e.currentTarget.matches(':focus-visible') && email.current?.again()}
    >
      <Scramble ref={email} text={identity.email} />
      <span aria-hidden="true">↗</span>
    </a>
  );
}

/** GitHub, LinkedIn and the résumé. */
const Elsewhere = () =>
  identity.links.map((l) => (
    <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="link">
      {l.label}
    </a>
  ));

function ContactBody({ signals }: { signals: FormSignals }) {
  return (
    <>
      <p className="panel__lede">{copy.panels.contactLede}</p>
      <Email />
      <ContactForm signals={signals} />
      <div className="links">
        <Elsewhere />
        <a href="/privacy" className="link">
          Privacy
        </a>
      </div>
    </>
  );
}

/**
 * The last stop shows its room: a small plate has the address and the way to the form, which opens in the window at the
 * left and leaves the Herald, the monitors and the desk to be seen. Shut or open, it is one and the same form, so
 * nothing typed is lost. Without 3D there is no room to show, and the form stands in the page.
 */
export const ContactPanel = forwardRef<HTMLElement>(function ContactPanel(_, ref) {
  const flat = useFlat();
  const wide = useSlim();
  const [open, setOpen] = useState(false);
  const shown = flat || open;
  const hung = wide && open;
  const pane = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const page = useRef('');
  const spot = useRef<Spot | null>(null);

  // Something typed keeps it open: while the city was being built, or when the visitor goes elsewhere and comes back.
  const typed = useRef(false);
  const signals = useMemo<FormSignals>(
    () => ({
      valid: () => {},
      typed: () => {
        typed.current = true;
        setOpen(true);
      },
      refused: () => {},
      sent: () => void (typed.current = false),
    }),
    [],
  );
  useSceneFrame((f) => {
    if (open && !typed.current && f.opacities[4]! < 0.01) setOpen(false);
  });

  const put = (at: Spot, el: HTMLElement) => {
    const view = pageView();
    const { left, width } = panePlace(at, { ...view, tab: EDGE });
    el.style.left = `${left.toFixed(1)}px`;
    el.style.width = `${width.toFixed(1)}px`;
    el.style.setProperty('--foot', `${Math.round(view.h)}px`);
    page.current = `${innerWidth} ${innerHeight}`;
    const { dataset } = el.closest('section')!;
    if (!dataset.placed) dataset.placed = 'true';
  };
  usePlace(
    pane,
    4,
    (at, el) => {
      spot.current = at;
      if (hung) put(at, el);
    },
    // Held while in use. A window of another size moves it all the same, or it might be left outside.
    () =>
      hung &&
      page.current === `${innerWidth} ${innerHeight}` &&
      !!pane.current?.contains(document.activeElement),
  );
  // in its place from the first moment, not only with the city's next picture
  useLayoutEffect(() => {
    if (!hung) return;
    const el = pane.current!;
    const section = el.closest('section')!;
    if (spot.current) put(spot.current, el);
    return () => {
      delete section.dataset.placed;
      el.removeAttribute('style');
      page.current = '';
    };
  }, [hung]);

  // The keyboard goes along: into the form as it opens, and back to the plate as it shuts.
  const asked = useRef(false);
  const turn = (to: boolean) => {
    asked.current = true;
    setOpen(to);
  };
  useEffect(() => {
    if (!asked.current) return;
    asked.current = false;
    // a finger would call up its keyboard over the form before that has been seen: there, only to its heading
    const to = !open
      ? plate.current!.querySelector('button')
      : pane.current!.querySelector<HTMLElement>(hasFinePointer() ? '[name=name]' : 'h2');
    to?.focus({ preventScroll: true });
  }, [open]);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || flat) return;
    e.stopPropagation();
    turn(false);
  };

  const title = <Headline as="h2" lines={copy.headlines.contact} max={[0.12, 0.075]} act="wave" />;

  return (
    <Panel ref={ref} at={4} id="contact" label="Contact" slim>
      <Sign ref={plate} className="contact__plate" hidden={shown} data-ui>
        <div>
          {title}
          <Email />
          <div className="links">
            <Elsewhere />
          </div>
        </div>
        <SignAction label="Write a message" onClick={() => turn(true)} />
      </Sign>
      <div className="contact__hold" onKeyDown={onKeyDown}>
        <Plate ref={pane} className="contact__pane" hidden={!shown}>
          {flat ? (
            title
          ) : (
            <div className="contact__top">
              <h2 className="say__words" tabIndex={-1}>
                {copy.panels.contact}
              </h2>
              <SignAction label="Close" quiet onClick={() => turn(false)} />
            </div>
          )}
          <ContactBody signals={signals} />
        </Plate>
      </div>
    </Panel>
  );
});
