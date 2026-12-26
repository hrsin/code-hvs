import type { CSSProperties } from 'react';
import { memory } from '@core/city/projects/memory';
import type { Project } from '@core/city/showcase/content';
import { Gather } from '../type/PageWords';
import { Screen } from './Screen';
import '../ui/sign/sign.css';

/** The projects as large pictures in two columns, the first across both when they are odd in number. */
export function Grid({ shown }: { shown: readonly Project[] }) {
  return (
    <section className="about__section works__grid" aria-label="Projects">
      {shown.map((p, i) => (
        <a
          key={p.slug}
          className="work sign"
          data-wide={i === 0 && shown.length % 2 === 1}
          href={`/projects/${p.slug}`}
          style={{ '--hue': p.accent, '--tone': p.accent } as CSSProperties}
          onClick={() => {
            memory.slug = p.slug;
          }}
        >
          <Screen project={p} run="pointed" />
          <div className="work__words">
            <h2>{p.name}</h2>
            <p>{p.tagline}</p>
            <p className="work__stack">
              Built with {new Intl.ListFormat('en-GB').format(p.detail.stack)}.
            </p>
          </div>
          {p.stat && (
            <p className="work__stat">
              <Gather
                text={`${p.stat.prefix ?? ''}${p.stat.value.toFixed(p.stat.decimals)}${p.stat.suffix ?? ''}`}
              />
              {p.stat.label}
            </p>
          )}
        </a>
      ))}
    </section>
  );
}
