import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from 'react';
import Icon from './Icon';

interface Props {
  title: string;
  onClose: () => void;
  /** Has no form. Nothing typed can get lost, so a click next to it closes it, too. */
  readOnly?: boolean;
  /** So much is typed here that Escape doesn't close it, because that is easily pressed. */
  guarded?: boolean;
  /** Something is running that mustn't be left alone, so nothing closes it. */
  busy?: boolean;
  /** For long forms and lists. */
  wide?: boolean;
  /** Gets the function that closes it, which brings the focus back to where it was before. */
  children: (close: () => void) => ReactNode;
}

/** The shade around a pop-up belongs to it as well, so only the place tells them apart. */
const isNextTo = ({ target, currentTarget, clientX, clientY }: MouseEvent) => {
  const { left, right, top, bottom } = currentTarget.getBoundingClientRect();
  const isInside = clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
  return target === currentTarget && !isInside;
};

/** A pop-up with a title and a close button. */
export default function FormDialog(props: Props) {
  const { title, onClose, readOnly, guarded, busy, wide, children } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const ignoresEscape = guarded || busy;

  useEffect(() => {
    if (dialog.current?.open) return;
    dialog.current?.showModal();
    // The close button would get the focus, and look as if it had been chosen.
    if (readOnly) heading.current?.focus();
  }, [readOnly]);

  const close = () => dialog.current?.close();

  return (
    <dialog
      ref={dialog}
      className={`md md-dialog ${wide ? 'is-wide' : ''}`}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={readOnly ? (event) => isNextTo(event) && close() : undefined}
      // Browsers without "closedby" ask first, but only once in a row.
      {...{ closedby: ignoresEscape ? 'none' : undefined }}
      onCancel={(event) => ignoresEscape && event.preventDefault()}
    >
      <div className="md-head">
        <h2 ref={heading} id={titleId} tabIndex={readOnly ? -1 : undefined}>
          {title}
        </h2>
        <button
          type="button"
          className="md-icon-btn"
          onClick={close}
          disabled={busy}
          aria-label="Close"
        >
          <Icon name="close" />
        </button>
      </div>
      {children(close)}
    </dialog>
  );
}
