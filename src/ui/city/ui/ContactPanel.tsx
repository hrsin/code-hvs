import { forwardRef, useEffect, useRef } from 'react';
import { copy, identity } from '@core/city/content';
import { EDGE, panePlace } from '@core/city/place';
import { Scramble, type PrintHandle } from '../type/Words';
import { ContactForm } from './ContactForm';
import { Head, Panel, Plate, useSlim } from './Panel';
import { useEngine } from './scene';
import { pageView, usePlace } from './usePlace';

function ContactBody() {
  const email = useRef<PrintHandle>(null);
  return (
    <>
      <p className="panel__lede">{copy.panels.contactLede}</p>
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
      <ContactForm button="sign" />
      <div className="links">
        {identity.links.map((l) => (
          <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="link">
            {l.label}
          </a>
        ))}
        <a href="/privacy" className="link">
          Privacy
        </a>
      </div>
    </>
  );
}

/**
 * The form hangs in the room's window, between two of its bars, and leaves the Herald and the desk to be seen. It is
 * one and the same form before the city is there and after, so nothing typed is lost; and it holds still while in use.
 */
export const ContactPanel = forwardRef<HTMLElement>(function ContactPanel(_, ref) {
  const engine = useEngine();
  const hung = useSlim();
  const plate = useRef<HTMLDivElement>(null);
  const page = useRef('');
  useEffect(() => {
    const el = plate.current!;
    const section = el.closest('section')!;
    if (!hung) return;
    return () => {
      delete section.dataset.placed;
      el.removeAttribute('style');
      page.current = '';
    };
  }, [hung]);

  usePlace(
    plate,
    4,
    (spot, el) => {
      if (!hung) return;
      const view = pageView();
      const { left, width } = panePlace(spot, { ...view, tab: EDGE });
      el.style.left = `${left.toFixed(1)}px`;
      el.style.width = `${width.toFixed(1)}px`;
      el.style.setProperty('--foot', `${Math.round(view.h)}px`);
      page.current = `${innerWidth} ${innerHeight}`;
      const { dataset } = el.closest('section')!;
      if (!dataset.placed) dataset.placed = 'true';
    },
    // a window of another size moves it all the same, or it might be left outside
    () =>
      page.current === `${innerWidth} ${innerHeight}` &&
      !!plate.current?.contains(document.activeElement),
  );

  return (
    <Panel ref={ref} at={4} id="contact" label="Contact">
      {engine ? null : <Head index="04" label="Contact" title={copy.panels.contact} />}
      <Plate ref={plate}>
        {engine ? <h2 className="say__words">{copy.panels.contact}</h2> : null}
        <ContactBody />
      </Plate>
    </Panel>
  );
});
