import { useLayoutEffect, type RefObject } from 'react';

/** Tells the menu how wide the open page's own scrollbar is (--scroller), so its button clears the page's bar. */
export function useScroller(page: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const el = page.current!;
    const root = document.documentElement.style;
    const ro = new ResizeObserver(() =>
      root.setProperty('--scroller', `${el.offsetWidth - el.clientWidth}px`),
    );
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.removeProperty('--scroller');
    };
  }, [page]);
}
