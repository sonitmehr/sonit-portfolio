import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
  onKeep: () => void;
  onDelete: () => void;
}

/** Asks before something is gone for good. */
export default function DeleteQuestion({ children, onKeep, onDelete }: Props) {
  return (
    <>
      <p className="rt-note">{children}</p>
      <div className="ct-modal-actions">
        <button type="button" className="ct-btn-ghost" onClick={onKeep}>
          Keep it
        </button>
        <button type="button" className="ct-btn-danger" onClick={onDelete}>
          Delete it
        </button>
      </div>
    </>
  );
}
