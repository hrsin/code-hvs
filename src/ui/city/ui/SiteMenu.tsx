import { useEffect } from 'react';
import { identity, sections } from '@core/city/content';
import { sectionAnchor } from '@core/city/engine/timeline';
import { PROJECTS } from '@core/city/showcase/content';
import { MetroMenu, type Station } from './MetroMenu';
import { ABOUT, follow, PROJECTS_PAGE } from './pages';
import { useEngine, useFlat } from './scene';

// The menu's stations. Each flies the camera to the scene's section of the same id, except About and
// Projects: they open their pages. About's parts are the scene's Experience and Skills.
const stations: Station[] = [
  { id: 'hero', label: 'Home', href: '/', about: 'Back to the start', light: 'var(--cyan)' },
  {
    id: 'about',
    label: 'About',
    href: ABOUT,
    about: [
      { id: 'about', label: 'Experience', href: '/#about' },
      { id: 'skills', label: 'Skills', href: '/#skills' },
    ],
    light: 'var(--lime)',
  },
  {
    id: 'projects',
    label: 'Projects',
    href: PROJECTS_PAGE,
    about: `${PROJECTS.length} projects I've worked on`,
    light: 'var(--amber)',
  },
  {
    id: 'contact',
    label: 'Contact',
    href: '/#contact',
    about: 'Send me a message',
    light: 'var(--magenta)',
  },
];

/** The site's main menu: each station flies the camera to its section, and About and Projects open their pages. */
export function SiteMenu({ active }: { active: number }) {
  const engine = useEngine();
  const flat = useFlat();

  // a link opened in a new tab (or shared), e.g. /#skills, starts at that section
  useEffect(() => {
    if (location.pathname !== '/') return;
    const id = location.hash === '#experience' ? '#about' : location.hash; // the name the section used to have
    const i = sections.findIndex((s) => `#${s.id}` === id);
    if (i < 0) return;
    if (engine) engine.jumpTo(sectionAnchor(i));
    else if (flat) document.getElementById(sections[i]!.id)?.scrollIntoView();
  }, [engine, flat]);

  return (
    <MetroMenu
      stations={stations}
      activeId={sections[active].id}
      links={identity.links}
      onNavigate={(_, href) => follow(href === '/' ? '/#hero' : href, engine)}
    />
  );
}
