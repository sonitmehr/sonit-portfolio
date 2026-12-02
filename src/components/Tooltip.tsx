import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface Props {
  content: ReactNode;
  label?: string;
  className?: string;
  children: ReactNode;
}

const WIDTH = 256;

/** Button whose details show on hover, focus or tap, and hide on Esc. */
export default function Tooltip({ content, label, className, children }: Props) {
  const id = useId();
  const ref = useRef<HTMLButtonElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number; below: boolean } | null>(null);
  const open = place !== null;

  const show = () => {
    const box = ref.current!.getBoundingClientRect();
    const left = box.left + box.width / 2 - WIDTH / 2;
    const below = box.top < 220;
    setPlace({
      left: Math.max(8, Math.min(left, document.documentElement.clientWidth - WIDTH - 8)),
      top: below ? box.bottom + 8 : box.top - 8,
      below,
    });
  };
  const hide = () => setPlace(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && hide();
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) hide();
    };
    window.addEventListener('scroll', hide, { passive: true });
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('scroll', hide);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  return (
    <>
      <button
        ref={ref}
        type="button"
        className={className}
        aria-label={label}
        aria-describedby={open ? id : undefined}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onClick={show}
      >
        {children}
      </button>
      {place &&
        createPortal(
          <div className="rpg">
            <div
              role="tooltip"
              id={id}
              className="rpg-tooltip"
              style={{
                left: place.left,
                top: place.top,
                width: WIDTH,
                transform: place.below ? undefined : 'translateY(-100%)',
              }}
            >
              {content}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
