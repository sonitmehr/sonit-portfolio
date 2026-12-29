import { useCallback, useEffect, useRef, useState } from 'react';

/** A short message at the bottom of the screen that goes away by itself. */
export function useNotice() {
  const [shown, setShown] = useState<{ text: string; failed: boolean }>();
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const show = useCallback((text: string, failed = false) => {
    // The timer of an earlier message must not take this one away.
    clearTimeout(timer.current);
    setShown({ text, failed });
    timer.current = window.setTimeout(() => setShown(undefined), failed ? 8000 : 4000);
  }, []);

  /** Says how it went once something is saved, or couldn't be. */
  const save = useCallback(
    async (write: Promise<unknown>, done?: string) => {
      try {
        await write;
        if (done) show(done);
      } catch (err) {
        console.warn('Not saved:', err);
        show('That couldn’t be saved. Please try again.', true);
      }
    },
    [show],
  );

  // Always on the page: screen readers only read out what changes in a place they know.
  const notice = (
    <div className="md md-notice" role="status">
      {shown && <p className={shown.failed ? 'is-failed' : undefined}>{shown.text}</p>}
    </div>
  );
  return { notice, show, save };
}
