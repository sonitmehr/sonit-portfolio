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
      <p>{children}</p>
      <div className="md-dialog-actions">
        <button type="button" className="md-btn" onClick={onKeep}>
          Keep it
        </button>
        <button type="button" className="md-btn is-danger" onClick={onDelete}>
          Delete it
        </button>
      </div>
    </>
  );
}
