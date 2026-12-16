import { copy, identity } from '@core/city/content';
import type { EngineHandle } from '@core/city/engine/Engine';
import { CityPage } from '../about/shared/CityPage';
import { Rise, Soft } from '../type/PageWords';
import { ContactForm } from '../ui/ContactForm';
import './ContactPage.css';

/** The form, and the other ways to reach me beside it. */
export function ContactPage({ engine, ready }: { engine: EngineHandle | null; ready: boolean }) {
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
        <div className="about__plate write__plate">
          <ContactForm />
        </div>
      </section>
    </CityPage>
  );
}
