import { useEffect, useRef } from 'react';
import { identity, sections } from '@core/city/content';
import { sectionAnchor } from '@core/city/engine/timeline';
import { PROJECTS } from '@core/city/showcase/content';
import { MetroMenu, type Station } from './MetroMenu';
import { ABOUT, CONTACT, follow, PROJECTS_PAGE, scrollToStop, useCityRoute } from './pages';
import { useEngine, useFlat } from './scene';

// The menu's stations. Home flies the camera back to the start; the others open their pages. About's parts are
// the scene's Experience and Skills.
const stations: Station[] = [
  { id: 'hero', label: 'Home', href: '/', about: 'Back to the start', light: 'var(--sign-gold)' },
  {
    id: 'about',
    label: 'About',
    href: ABOUT,
    about: [
      { id: 'about', label: 'Experience', href: '/#about' },
      { id: 'skills', label: 'Skills', href: '/#skills' },
    ],
    light: 'var(--sign-gold)',
  },
  {
    id: 'projects',
    label: 'Projects',
    href: PROJECTS_PAGE,
    about: `${PROJECTS.length} projects I've worked on`,
    light: 'var(--sign-gold)',
  },
  {
    id: 'contact',
    label: 'Contact',
    href: CONTACT,
    about: 'Send me a message',
    light: 'var(--sign-gold)',
  },
];

/** The site's main menu, on the city and on every page over it. `active` is the section the camera is at. */
export function SiteMenu({ active }: { active: number }) {
  const engine = useEngine();
  const flat = useFlat();
  const { page } = useCityRoute();

  const go = (href: string) => {
    // the page that is already open: back to its top, without another step in the history
    if (page !== 'home' && href === location.pathname.replace(/(.)\/$/, '$1'))
      return document.querySelector('.about')?.scrollTo({ top: 0 });
    follow(href === '/' ? '/#hero' : href, engine);
  };

  const first = useRef(location.hash); // the address follows the city later on (useAddress)
  const placed = useRef(false); // once: the visitor may have moved on by the time the engine is there
  // a link opened in a new tab (or shared), e.g. /#skills, starts at that section
  useEffect(() => {
    if (location.pathname !== '/' || (placed.current && !flat)) return;
    const hash = engine ? first.current : location.hash;
    const id = hash === '#experience' ? '#about' : hash; // the name the section used to have
    const i = sections.findIndex((s) => `#${s.id}` === id);
    if (i < 0) return;
    placed.current = true;
    if (engine) engine.jumpTo(sectionAnchor(i));
    else if (flat) document.getElementById(sections[i]!.id)?.scrollIntoView();
    else scrollToStop(sections[i]!.id, 'auto');
  }, [engine, flat]);

  return (
    <MetroMenu
      stations={stations}
      activeId={page === 'home' ? sections[active].id : page === 'project' ? 'projects' : page}
      onPage={page !== 'home'}
      links={identity.links}
      onNavigate={(_, href) => go(href)}
    />
  );
}
