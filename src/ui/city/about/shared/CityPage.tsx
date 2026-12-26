import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { EngineHandle } from '@core/city/engine/Engine';
import { DaySwitch } from '../../ui/DaySwitch';
import { SignAction } from '../../ui/sign/SignAction';
import { served } from '../../type/effects';
import { PageFoot } from './PageFoot';
import { useScroller } from '../../ui/scroller';
import { closePage, follow, isSiteLink, kept, plainClick, type PageId } from '../../ui/pages';

interface Props {
  id: PageId;
  label: string;
  /** the part of the page shown, when it is not all of it */
  section?: string | undefined;
  engine: EngineHandle | null;
  ready: boolean;
  children: ReactNode;
}

/** A page that stands over the city: the city behind a veil, the bar with the way back, and scrolling of its own. */
export function CityPage({ id, label, section, engine, ready, children }: Props) {
  const page = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const was = useRef(section);

  const [there] = useState(() => served.now); // it was being read already: it does not fade in

  useScroller(page);

  // start at the part the address names, or where the page was left
  useEffect(() => {
    const el = page.current!;
    // an address such as /experience#daq names one part of the page
    const part = /^#[a-z][a-z0-9-]*$/.test(location.hash) ? el.querySelector(location.hash) : null;
    if (was.current !== section) kept[id] = 0; // from one part of the page to another, or to all of it
    was.current = section;
    if (kept[id]) el.scrollTop = kept[id];
    else if (part) part.scrollIntoView({ block: 'start' });
    else el.scrollTop = 0;
  }, [id, section]);

  // The city is live behind the top of the page; past that it holds still under a deeper veil.
  useEffect(() => {
    const el = page.current!;
    let past: boolean | null = null;
    const onScroll = () => {
      kept[id] = el.scrollTop;
      const k = Math.min(1, el.scrollTop / (innerHeight * 0.7));
      el.style.setProperty('--deep', k.toFixed(3));
      if ((k === 1) !== past) engine?.setCovered((past = k === 1));
    };
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      engine?.setCovered(false);
    };
  }, [engine, id]);

  useEffect(() => {
    // This runs a moment after the page shows. Whoever is in it already (typing in a field, say) keeps the focus;
    // so does the menu, which on a slow line can be open before the page is here.
    const taken = page.current!.contains(document.activeElement);
    if (!taken && !document.querySelector('.metro[data-open="true"]'))
      back.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) closePage(); // the helix uses Escape itself
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  return (
    <div
      ref={page}
      className="about"
      role="dialog"
      aria-label={label}
      data-ui
      data-city={ready}
      data-there={there || undefined}
      onClick={(e) => {
        // the site's own links go through one door, so that "back" returns here
        if (e.defaultPrevented) return; // a sign's link has gone through it already
        const href = (e.target as Element).closest('a')?.getAttribute('href');
        if (!isSiteLink(href) || !plainClick(e)) return;
        e.preventDefault();
        follow(href, engine);
      }}
    >
      <div className="about__veil" aria-hidden="true" />
      <header className="about__bar">
        <SignAction
          ref={back}
          back
          className="about__back"
          name="Back to the city"
          label={
            <span>
              Back<span className="about__back-rest"> to the city</span>
            </span>
          }
          onClick={closePage}
        />
        <DaySwitch engine={engine} />
      </header>
      {children}
      <PageFoot short={id === 'contact'} />
    </div>
  );
}
