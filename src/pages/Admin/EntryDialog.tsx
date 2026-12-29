import { useState, type ReactNode } from 'react';
import DeleteQuestion from './DeleteQuestion';
import FormDialog from './FormDialog';

interface Props {
  title: string;
  /** What the main button says. */
  action: string;
  /** The fields. */
  children: ReactNode;
  onSave: () => void;
  /** These two are left out for something new. */
  question?: ReactNode;
  onDelete?: () => void;
  onClose: () => void;
}

/** A pop-up with a form that adds, changes or deletes something. It closes right away. */
export default function EntryDialog(props: Props) {
  const { title, action, children, onSave, question, onDelete, onClose } = props;
  const [deleting, setDeleting] = useState(false);

  return (
    <FormDialog title={title} onClose={onClose}>
      {(close) => (
        <form
          className="md-form"
          onSubmit={(event) => {
            event.preventDefault();
            onSave();
            close();
          }}
        >
          {deleting && onDelete ? (
            <DeleteQuestion
              onKeep={() => setDeleting(false)}
              onDelete={() => {
                onDelete();
                close();
              }}
            >
              {question}
            </DeleteQuestion>
          ) : (
            <>
              {children}
              <div className="md-dialog-actions">
                {onDelete && (
                  <div className="md-dialog-more">
                    <button
                      type="button"
                      className="md-btn is-danger"
                      onClick={() => setDeleting(true)}
                    >
                      Delete
                    </button>
                  </div>
                )}
                <button type="submit" className="md-btn is-filled">
                  {action}
                </button>
              </div>
            </>
          )}
        </form>
      )}
    </FormDialog>
  );
}
