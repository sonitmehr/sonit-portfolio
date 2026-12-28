import { useEffect, useId, useRef, type ReactNode } from 'react';

interface Props {
  title: string;
  onClose: () => void;
  /** Gets the function that closes it, which brings the focus back to where it was before. */
  children: (close: () => void) => ReactNode;
}

/** A pop-up with a title and a close button. */
export default function FormDialog({ title, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const close = () => dialog.current?.close();

  return (
    <dialog ref={dialog} className="rt-dialog" aria-labelledby={titleId} onClose={onClose}>
      <div className="ct-modal-header">
        <h3 id={titleId}>{title}</h3>
        <button type="button" className="ct-modal-close" onClick={close} aria-label="Close">
          ✕
        </button>
      </div>
      {children(close)}
    </dialog>
  );
}
