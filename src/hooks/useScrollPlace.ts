import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

// How far down each page was when it was left. Lasts for the visit.
const places = new Map<string, number>();
let lastPage = '';

/** Whether the visitor was here before and comes back: with Back or Forward, or from a post to its list. */
export function useReturning() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  const [returning] = useState(
    places.has(pathname) && (type === 'POP' || lastPage.startsWith(`${pathname}/`)),
  );
  return returning;
}

/** Opens a page at its top, or where it was left when the visitor comes back to it. */
export function useScrollPlace() {
  const { pathname } = useLocation();
  const type = useRef(useNavigationType());
  const returning = useReturning();

  useLayoutEffect(() => {
    if (returning) window.scrollTo(0, places.get(pathname)!);
    else if (type.current !== 'POP') window.scrollTo(0, 0);
    lastPage = pathname;

    // The address changes before the page does, so scrolling meant for the next page is not saved here.
    const save = () => {
      if (window.location.pathname === pathname) places.set(pathname, window.scrollY);
    };
    save();
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, [pathname, returning]);
}
