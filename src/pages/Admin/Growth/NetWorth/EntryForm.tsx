import { useState } from 'react';
import { wholeMoney } from '../../../ExpenseTracker/format';
import DeleteQuestion from '../../DeleteQuestion';
import FormDialog from '../../FormDialog';
import {
  compare,
  KINDS,
  latestValue,
  readAmount,
  type Details,
  type Entry,
  type Kind,
} from './entries';

interface Props {
  /** Left out for a new one. */
  entry?: Entry;
  /** The day in India, such as "2026-12-28". */
  today: string;
  onSave: (details: Details) => void;
  onDelete: () => void;
  onClose: () => void;
}

const toText = (amount?: number | null) =>
  amount?.toLocaleString('en-IN', { maximumFractionDigits: 2 }) ?? '';

/** Says what the amounts mean, also to show whether a zero is missing. */
function explain(kind: Kind, paid: number | null, value: number | null) {
  if (kind === 'loan') {
    return value === null
      ? 'What you still have to pay back.'
      : `${wholeMoney.format(value)} comes off your net worth.`;
  }
  const worth = value ?? paid;
  if (worth === null)
    return 'One of the two is enough. Without a value, it counts at what you paid.';
  const change = compare(worth, paid);
  const comparison = change && `, ${change.text} ${change.isGain ? 'more' : 'less'} than you paid`;
  return `Counts as ${wholeMoney.format(worth)}${comparison ?? ''}.`;
}

/** Adds, changes or deletes an entry. */
export default function EntryForm({ entry, today, onSave, onDelete, onClose }: Props) {
  const [kind, setKind] = useState<Kind>(entry?.kind ?? 'investment');
  const [name, setName] = useState(entry?.name ?? '');
  const [paidText, setPaidText] = useState(toText(entry?.paid));
  const [valueText, setValueText] = useState(toText(entry && latestValue(entry)?.amount));
  const [bought, setBought] = useState(entry?.bought ?? '');
  const [note, setNote] = useState(entry?.note ?? '');
  const [deleting, setDeleting] = useState(false);

  const isLoan = kind === 'loan';
  const paid = isLoan ? null : readAmount(paidText);
  const value = readAmount(valueText);
  const isMistaken = Number.isNaN(paid) || Number.isNaN(value);

  const store = () => {
    const earlier = (entry?.values ?? []).filter(({ day }) => day !== today);
    onSave({
      kind,
      name: name.trim(),
      paid,
      values: value === null ? [] : [...earlier, { day: today, amount: value }],
      bought: isLoan ? '' : bought,
      note: note.trim(),
    });
  };

  return (
    <FormDialog title={entry ? `Edit ${entry.name}` : 'Add an entry'} onClose={onClose}>
      {(close) => (
        <form
          className="md-form"
          onSubmit={(event) => {
            event.preventDefault();
            store();
            close();
          }}
        >
          {deleting ? (
            <DeleteQuestion
              onKeep={() => setDeleting(false)}
              onDelete={() => {
                onDelete();
                close();
              }}
            >
              Delete {entry!.name} with its earlier values? This can’t be undone.
            </DeleteQuestion>
          ) : (
            <>
              <fieldset className="nw-kinds">
                <legend className="md-label">Type</legend>
                {KINDS.map((option) => (
                  <label key={option.kind} className="md-chip">
                    <input
                      type="radio"
                      name="kind"
                      checked={kind === option.kind}
                      onChange={() => setKind(option.kind)}
                    />
                    {option.label}
                  </label>
                ))}
              </fieldset>
              <div className="md-field">
                <label htmlFor="nw-name">Name</label>
                <input
                  id="nw-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={KINDS.find((option) => option.kind === kind)?.example}
                  maxLength={80}
                  pattern=".*\S.*"
                  title="Give it a name"
                  autoComplete="off"
                  required
                />
              </div>
              <div className={isLoan ? undefined : 'md-pair'}>
                {!isLoan && (
                  <div className="md-field">
                    <label htmlFor="nw-paid">Paid in total, ₹</label>
                    <input
                      id="nw-paid"
                      inputMode="decimal"
                      value={paidText}
                      onChange={(event) => setPaidText(event.target.value)}
                      autoComplete="off"
                    />
                  </div>
                )}
                <div className="md-field">
                  <label htmlFor="nw-value">{isLoan ? 'Still to pay, ₹' : 'Worth today, ₹'}</label>
                  <input
                    id="nw-value"
                    inputMode="decimal"
                    value={valueText}
                    onChange={(event) => setValueText(event.target.value)}
                    autoComplete="off"
                    required={paid === null}
                  />
                </div>
              </div>
              {isMistaken ? (
                <p className="md-message is-failed" role="alert">
                  Amounts can only have digits, such as 1,20,000.
                </p>
              ) : (
                <p className="md-note">{explain(kind, paid, value)}</p>
              )}
              {!isLoan && (
                <div className="md-field">
                  <label htmlFor="nw-bought">Bought on (optional)</label>
                  <input
                    id="nw-bought"
                    type="date"
                    max={today}
                    value={bought}
                    onChange={(event) => setBought(event.target.value)}
                  />
                </div>
              )}
              <div className="md-field">
                <label htmlFor="nw-note">Note (optional)</label>
                <textarea
                  id="nw-note"
                  rows={2}
                  maxLength={500}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </div>
              <div className="md-dialog-actions">
                {entry && (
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
                <button type="submit" className="md-btn is-filled" disabled={isMistaken}>
                  {entry ? 'Save' : 'Add entry'}
                </button>
              </div>
            </>
          )}
        </form>
      )}
    </FormDialog>
  );
}
