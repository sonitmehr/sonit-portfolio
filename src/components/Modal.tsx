import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface Props {
  title: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}

const FOCUSABLE =
  'a[href]:not([tabindex="-1"]), button:not(:disabled), input:not([tabindex="-1"]), textarea';

/** Accessible dialog: traps focus, closes on Esc, restores focus afterwards. */
export default function Modal({ title, onClose, className = '', children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const dialog = ref.current!;
    const overflow = document.body.style.overflowY;
    document.body.style.overflowY = 'hidden';
    dialog.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
      if (event.key !== 'Tab') return;
      const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflowY = overflow;
      previous?.focus?.({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div className="rpg">
      <div
        className="rpg-backdrop"
        onMouseDown={(event) => {
          if (event.target !== event.currentTarget) return;
          // Otherwise this click takes away the focus that closing gives back.
          event.preventDefault();
          onClose();
        }}
      >
        <div
          ref={ref}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          tabIndex={-1}
          className={`rpg-panel rpg-modal p-6 sm:p-8 ${className}`}
        >
          <button type="button" className="rpg-close" aria-label="Close" onClick={onClose}>
            ✕
          </button>
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
