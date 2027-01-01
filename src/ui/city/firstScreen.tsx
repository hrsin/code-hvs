import { renderToString } from 'react-dom/server';
import type { CityRoute } from '@core/city/routes';
import { projectIndex } from '@core/city/showcase/content';
import { AboutPage } from './about/AboutPage';
import { ContactPage } from './contact/ContactPage';
import { ProjectsPage } from './projects/ProjectsPage';
import { ProjectPage } from './showcase/components/ProjectPage';
import layer from './showcase/components/ProjectLayer.module.css';
import './showcase/tokens.css';

const nothing = () => {};

/**
 * A page as the app will draw it, made on the server (ADR-106): it can be read while the app is on its way. Empty for the
 * home page, which begins before the gates, and for a part of About, which may start further down (/experience#bms).
 */
export function firstScreen(route: CityRoute): string {
  const page = { engine: null, ready: false };
  if (route.page === 'project') {
    const index = projectIndex(route.slug);
    if (index < 0) return '';
    return renderToString(
      <div className={`sc-root ${layer.root}`}>
        <div className={layer.page}>
          <ProjectPage
            index={index}
            closing={false}
            origin={() => undefined}
            onClose={nothing}
            onShow={nothing}
            onClosed={nothing}
          />
        </div>
      </div>,
    );
  }
  if (route.page === 'home' || ('section' in route && route.section)) return '';
  const Page = { about: AboutPage, projects: ProjectsPage, contact: ContactPage }[route.page];
  // the form waits for the app: what is typed before it would be lost
  return renderToString(<Page {...page} />).replace('<form ', '<form inert ');
}
