import { useEffect, useState } from 'react';
import { PROJECTS, projectIndex } from '@core/city/showcase/content';
import { useEngine } from '../../ui/scene';
import { useDay } from '../../ui/theme';
import { useFront } from '../../ui/useFront';
import { useRoute } from '../lib/route';
import { ProjectPage } from './ProjectPage';
import styles from './ProjectLayer.module.css';
import '../fonts.css';
import '../tokens.css';

/**
 * The projects over the city: the page at /projects/<slug>, and a live region for whichever panel comes to the front.
 * The panels themselves are the city's: it turns them by drag and arrow keys, and a click on the front one opens its
 * page (`openProject`, App.tsx). `on` is true while the city rests at them.
 */
export function ProjectLayer({ on }: { on: boolean }) {
  const engine = useEngine();
  const route = useRoute();
  const day = useDay();
  const front = useFront();

  // the page on show: the open one, or the one still closing after the route went back
  const [prevSlug, setPrevSlug] = useState(route.slug);
  const [leaving, setLeaving] = useState<string | null>(null);
  if (route.slug !== prevSlug) {
    setPrevSlug(route.slug);
    setLeaving(route.slug === null ? prevSlug : null);
  }
  const pageSlug = route.slug ?? leaving;
  const pageIndex = projectIndex(pageSlug);
  const covered = route.slug !== null;

  // a page over the city: it holds still, and closing the page lands on its project
  useEffect(() => {
    document.documentElement.classList.toggle('work-open', covered);
    engine?.setCovered(covered);
    if (route.slug && projectIndex(route.slug) >= 0) engine?.projects.show(route.slug);
  }, [engine, covered, route.slug]);

  const project = PROJECTS[front]!;
  return (
    <div data-mode={day ? 'day' : 'night'} className={`sc-root ${styles.root}`}>
      <p className="visually-hidden" aria-live="polite">
        {on && engine
          ? `Project ${front + 1} of ${PROJECTS.length}: ${project.name}, ${project.kind}. ${project.tagline}`
          : ''}
      </p>
      {pageIndex >= 0 && (
        <div className={styles.page}>
          <ProjectPage
            index={pageIndex}
            closing={route.slug === null}
            // it opens out of the middle of the city (null), or at once where there is none
            origin={() => (engine ? null : undefined)}
            onClose={route.close}
            onShow={route.replace}
            onClosed={() => {
              setLeaving(null);
              if (document.activeElement?.closest('.metro')) return; // left through the menu, for somewhere else
              // back to the project it came from: in the card beside the panels, or in the list without 3D
              document
                .querySelector<HTMLElement>(
                  `#projects :is(.demo__title, .card) a[href="/projects/${pageSlug}"]`,
                )
                ?.focus({ preventScroll: true });
            }}
          />
        </div>
      )}
    </div>
  );
}
