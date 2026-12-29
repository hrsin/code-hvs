import { copy, identity } from '@core/city/content';
import { CONTACT } from '../../ui/pages';
import './PageFoot.css';

/** The slim strip that ends a page: how to reach me, and the small print. `short`: the small print alone. */
export function PageFoot({ short }: { short: boolean }) {
  return (
    <footer className="foot">
      {!short && (
        <>
          <p className="foot__ask">
            {copy.footer.text} <a href={CONTACT}>{copy.footer.link}</a>
          </p>
          <ul className="foot__links" aria-label="Elsewhere">
            <li>
              <a href={`mailto:${identity.email}`}>Email</a>
            </li>
            {identity.links.map((l) => (
              <li key={l.href}>
                <a href={l.href} target="_blank" rel="noreferrer">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="foot__print">
        <a href="/privacy">Privacy</a>
        <span>
          © {new Date().getFullYear()} {identity.brand} · {identity.name}
        </span>
      </p>
    </footer>
  );
}
