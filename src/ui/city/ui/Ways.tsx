import { copy } from '@core/city/content';
import { SECTION_IDS } from '@core/city/engine/timeline';
import { follow, plainClick } from './pages';
import { useEngine } from './scene';
import './Ways.css';

const { label, items } = copy.ways;

/**
 * One click from every section to what most visitors come for (ADR-146). The rail says where the page is, and the menu
 * leads round the whole site; this stays in sight, on phones too. `active`: the section the page is at.
 */
export function Ways({ active }: { active: number }) {
  const engine = useEngine();
  return (
    <nav className="ways on-sign" aria-label={label} data-ui>
      {items.map(({ label: word, name, href }) => {
        const section = href.startsWith('/#');
        return (
          <a
            key={href}
            className="ways__go"
            href={href}
            aria-label={name}
            aria-current={(section && href === `/#${SECTION_IDS[active]}`) || undefined}
            {...(section
              ? {
                  onClick: (e) => {
                    if (!plainClick(e)) return;
                    e.preventDefault();
                    follow(href, engine);
                  },
                }
              : { target: '_blank', rel: 'noreferrer' })}
          >
            {word}
          </a>
        );
      })}
    </nav>
  );
}
