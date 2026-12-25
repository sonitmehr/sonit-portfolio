import { useLayoutEffect, useRef } from 'react';
import { useNavigationType } from 'react-router-dom';

/** Opens a page at its top when a link led here. Back and forward keep their place. */
export function useScrollTop() {
  const type = useRef(useNavigationType());
  useLayoutEffect(() => {
    if (type.current !== 'POP') window.scrollTo(0, 0);
  }, []);
}
