import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation, useNavigationType } from 'react-router-dom';
import { reducedMotion } from './motion';

/** The address to show. On the way to another page it waits for the browser to take a picture of the old one, which then fades out over the new (sv-motion.css). */
export function usePageFade() {
  const location = useLocation(), type = useNavigationType();
  const shown = useRef({ location, type });
  const [, redraw] = useState(0);
  const leaving = shown.current.location.pathname !== location.pathname;
  if (!leaving) shown.current = { location, type };
  useLayoutEffect(() => {
    if (!leaving) return;
    let stale = false;
    const arrive = () => { if (!stale) { shown.current = { location, type }; redraw((count) => count + 1); } };
    if (!document.startViewTransition || document.hidden || reducedMotion()) arrive();
    else {
      const fade = document.startViewTransition(() => flushSync(arrive));
      // Another click during the fade ends it early, which is not an error.
      fade.ready.catch(() => {});
      fade.finished.catch(() => {});
    }
    return () => { stale = true; };
  }, [leaving, location]);
  return shown.current;
}
