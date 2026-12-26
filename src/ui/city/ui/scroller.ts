import { useLayoutEffect, type RefObject } from 'react';

/** Tells the menu how wide the open page's own scrollbar is (--scroller), so its button clears the page's bar. */
export function useScroller(page: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const el = page.current!;
    const root = document.documentElement.style;
    let raf = 0;
    // a frame later: it moves the menu, which is watched too, and WebKit reports that in the same frame as an error
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() =>
        root.setProperty('--scroller', `${el.offsetWidth - el.clientWidth}px`),
      );
    });
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      root.removeProperty('--scroller');
    };
  }, [page]);
}
