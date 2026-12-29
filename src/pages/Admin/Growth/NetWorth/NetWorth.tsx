import { useState } from 'react';
import { addDays, dayOf } from '../../../../../functions/shared.mjs';
import { formatDate } from '../../../../utils';
import { shortDate, wholeMoney } from '../../../ExpenseTracker/format';
import Icon from '../../Icon';
import FormDialog from '../../FormDialog';
import { useClock } from '../useGrowth';
import { compare, KINDS, latestValue, sum, worthOf, type Entry, type Kind } from './entries';
import EntryForm from './EntryForm';
import { ForgettingWarning, PassphraseForm, Setup, Unlock } from './Passphrase';
import { deleteEntry, saveEntry, useNetWorth } from './useNetWorth';
import './NetWorth.css';

/** "+₹62,000 (13.8%)" */
function Change({ worth, paid }: { worth: number; paid: number | null }) {
  const change = compare(worth, paid);
  if (!change) return null;
  return (
    <span className={`nw-change ${change.isGain ? 'is-gain' : ''}`}>
      {change.isGain ? '+' : '-'}
      {change.text}
    </span>
  );
}

function EntryRow({ entry, today, onEdit }: { entry: Entry; today: string; onEdit: () => void }) {
  const { name, paid, bought } = entry;
  const day = latestValue(entry)?.day;
  const details = [
    paid !== null && `Paid ${wholeMoney.format(paid)}`,
    bought && formatDate(bought),
  ];

  return (
    <button type="button" className="nw-line nw-entry md-hover" onClick={onEdit}>
      <span className="nw-name">{name}</span>
      <strong>{wholeMoney.format(worthOf(entry))}</strong>
      <span className="md-note">{details.filter(Boolean).join(', ')}</span>
      <Change worth={worthOf(entry)} paid={paid} />
      {day && day < addDays(today, -31) && (
        <span className="nw-old">Value from {shortDate(day)}</span>
      )}
    </button>
  );
}

interface GroupProps {
  kind: Kind;
  title: string;
  entries: Entry[];
  today: string;
  onEdit: (entry: Entry) => void;
}

/** All entries of a kind, the largest first. */
function Group({ kind, title, entries, today, onEdit }: GroupProps) {
  if (!entries.length) return null;
  const total = sum(entries.map(worthOf));
  const priced = entries.filter(({ paid }) => paid !== null);

  return (
    <section className="md-card nw-group" aria-labelledby={`nw-${kind}`}>
      <div className="nw-line">
        <h2 id={`nw-${kind}`}>{title}</h2>
        {/* Subtracted, because "-total" turns nothing into "-₹0". */}
        <strong>{wholeMoney.format(kind === 'loan' ? 0 - total : total)}</strong>
        <Change worth={sum(priced.map(worthOf))} paid={sum(priced.map(({ paid }) => paid ?? 0))} />
      </div>
      <ul>
        {[...entries]
          .sort((a, b) => worthOf(b) - worthOf(a) || a.name.localeCompare(b.name))
          .map((entry) => (
            <li key={entry.id}>
              <EntryRow entry={entry} today={today} onEdit={() => onEdit(entry)} />
            </li>
          ))}
      </ul>
    </section>
  );
}

/** The Net worth tab of Admin > Growth. */
export default function NetWorth() {
  const today = dayOf(useClock());
  const netWorth = useNetWorth();
  const { vault, key, entries, unreadable, saving, problem, save } = netWorth;
  const [editing, setEditing] = useState<Entry | 'new'>();
  const [changing, setChanging] = useState(false);
  const [notice, setNotice] = useState('');

  if (vault === null) {
    return (
      <div className="md">
        <Setup onSubmit={netWorth.setPassphrase} />
      </div>
    );
  }
  if (key === null) {
    return (
      <div className="md">
        <Unlock onSubmit={netWorth.unlock} />
      </div>
    );
  }
  if (!key || !entries) {
    return <p className="md md-note">{problem ?? 'Loading your net worth…'}</p>;
  }

  const owed = sum(entries.filter(({ kind }) => kind === 'loan').map(worthOf));
  const owned = sum(entries.map(worthOf)) - owed;
  const edited = editing === 'new' ? undefined : editing;

  return (
    <div className="md md-stack nw">
      {problem && (
        <p className="md-message is-failed" role="alert">
          {problem}
        </p>
      )}
      {unreadable > 0 && (
        <p className="md-message is-failed" role="alert">
          {unreadable === 1 ? 'One entry' : `${unreadable} entries`} couldn’t be decrypted, so the
          total is incomplete.
        </p>
      )}
      {entries.length ? (
        <>
          <section className="md-card" aria-labelledby="nw-title">
            <div className="md-head">
              <h2 id="nw-title">Net worth</h2>
              <span className="md-note nw-saving" role="status">
                {saving && 'Saving…'}
              </span>
              <button type="button" className="md-btn" onClick={() => setEditing('new')}>
                <Icon name="add" />
                Add entry
              </button>
            </div>
            <div>
              <p className="nw-total">{wholeMoney.format(owned - owed)}</p>
              {owed > 0 && (
                <p className="md-note">
                  {wholeMoney.format(owned)} minus {wholeMoney.format(owed)} in loans
                </p>
              )}
            </div>
          </section>
          {KINDS.map(({ kind, title }) => (
            <Group
              key={kind}
              kind={kind}
              title={title}
              entries={entries.filter((entry) => entry.kind === kind)}
              today={today}
              onEdit={setEditing}
            />
          ))}
        </>
      ) : (
        <div className="md-card">
          <p>
            Add your investments, your savings and the things you bought. Loans count too: they come
            off the total.
          </p>
          <div className="md-actions">
            <button type="button" className="md-btn is-filled" onClick={() => setEditing('new')}>
              Add your first entry
            </button>
          </div>
        </div>
      )}
      <section className="md-card" aria-labelledby="nw-privacy">
        <h2 id="nw-privacy">Privacy</h2>
        <p className="md-note">
          Everything here is encrypted with your passphrase. This device stays unlocked until you
          lock it or sign out.
        </p>
        <div className="md-actions">
          <button type="button" className="md-btn" onClick={netWorth.lock}>
            Lock
          </button>
          <button type="button" className="md-btn" onClick={() => setChanging(true)}>
            Change passphrase
          </button>
          <span className="md-message" role="status">
            {notice}
          </span>
        </div>
      </section>
      {editing && (
        <EntryForm
          entry={edited}
          today={today}
          onSave={(details) => save(saveEntry(key, edited?.id, details))}
          onDelete={() => save(deleteEntry(edited!.id))}
          onClose={() => setEditing(undefined)}
        />
      )}
      {changing && (
        <FormDialog title="Change passphrase" onClose={() => setChanging(false)}>
          {(close) => (
            <div className="md-form">
              <ForgettingWarning />
              <PassphraseForm
                isNew
                action="Change passphrase"
                onSubmit={async (passphrase) => {
                  await netWorth.setPassphrase(passphrase);
                  setNotice('Passphrase changed. Your other devices will ask for the new one.');
                  close();
                }}
              />
            </div>
          )}
        </FormDialog>
      )}
    </div>
  );
}
