import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { copy, identity } from '@core/city/content';
import type { Mast } from '@core/city/contact/mast';
import type { EngineHandle } from '@core/city/engine/Engine';
import { CityPage } from '../about/shared/CityPage';
import { Rise, Soft } from '../type/PageWords';
import { ContactForm, type FormSignals } from '../ui/ContactForm';
import { useFlat } from '../ui/scene';
import { Sign } from '../ui/sign/Sign';
import { useDay } from '../ui/theme';
import './ContactPage.css';

type View = typeof import('./MastView').MastView;
const MastView = lazy(async (): Promise<{ default: View }> => {
  try {
    return { default: (await import('./MastView')).MastView };
  } catch {
    return { default: (() => null) as unknown as View }; // the form doesn't need it
  }
});

/** The form, a radio mast that goes up as it is filled in, and the other ways to reach me. */
export function ContactPage({ engine, ready }: { engine: EngineHandle | null; ready: boolean }) {
  const flat = useFlat();
  const day = useDay();
  const mast = useRef<Mast | null>(null);
  const [valid, setValid] = useState<boolean[]>([]);
  const signals = useMemo<FormSignals>(
    () => ({
      valid: setValid,
      typed: () => mast.current?.pulse(),
      refused: (field) => mast.current?.fail(field),
      sent: () => mast.current?.send(),
    }),
    [],
  );
  return (
    <CityPage id="contact" label="Contact" engine={engine} ready={ready}>
      <section className="about__section write">
        <div>
          <Rise as="h1" text={copy.contactPage.title} />
          <Soft text={copy.contactPage.text} />
          <a className="write__email" href={`mailto:${identity.email}`}>
            {identity.email}
          </a>
          <p className="about__links">
            {identity.links.map((l) => (
              <a key={l.href} href={l.href} target="_blank" rel="noreferrer">
                {l.label}
              </a>
            ))}
          </p>
          <p>{identity.location}</p>
        </div>
        {!flat && (
          <div className="write__mast">
            <Suspense fallback={null}>
              <MastView key={String(day)} mast={mast} valid={valid} day={day} />
            </Suspense>
          </div>
        )}
        <Sign className="write__plate">
          <ContactForm signals={signals} />
        </Sign>
      </section>
    </CityPage>
  );
}
