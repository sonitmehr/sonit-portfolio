import { useEffect, useRef, useState, type FormEvent } from 'react';
import { formatPrice, tickerOf, zoneOf } from '../../../../functions/stocks/rules.mjs';
import { useTask } from '../Growth/useTask';
import {
  addStock,
  changeStock,
  deleteStock,
  findStocks,
  type Found,
  type Stock,
} from './useStocks';

interface Props {
  /** Left out for a new one. */
  stock?: Stock;
  /** The latest price of `stock`. */
  price?: number;
  /** The symbols that are on the list already. */
  taken: string[];
  save: (write: Promise<unknown>) => void;
  onAdded: () => void;
  onClose: () => void;
}

const HINTS = {
  above: 'You get an email when it comes down into this range.',
  inside: 'It is in this range now, so you get an email at the next check.',
  below: 'It is below this range now. You get an email when it climbs into it.',
};

/** Finds a stock by name, for a new entry. */
function Search({ taken, onPick }: { taken: string[]; onPick: (found: Found) => void }) {
  const [text, setText] = useState('');
  const [found, setFound] = useState<Found[]>();
  const { busy, run, message } = useTask();

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setFound(undefined);
    run(async () => {
      const stocks = await findStocks(text.trim());
      setFound(stocks);
      return stocks.length ? 'Pick one:' : '';
    });
  };

  return (
    <form className="ct-form" onSubmit={onSubmit}>
      <div className="ct-field">
        <label htmlFor="st-search">Company or symbol</label>
        <div className="st-search">
          <input
            id="st-search"
            enterKeyHint="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Infosys or INFY"
            maxLength={60}
            pattern=".*\S.*"
            title="Type a company or a symbol"
            autoComplete="off"
            autoFocus
            required
          />
          <button type="submit" className="ct-btn-primary" disabled={busy}>
            {busy ? 'Searching…' : 'Search'}
          </button>
        </div>
      </div>
      {found?.length === 0 ? (
        <p className="rt-note" role="status">
          Nothing found on the NSE or BSE. Try the company’s full or newest name: Zomato, for
          example, is called Eternal now.
        </p>
      ) : (
        message
      )}
      {Boolean(found?.length) && (
        <ul className="st-found">
          {found!.map((stock) => {
            const isTaken = taken.includes(stock.symbol);
            return (
              <li key={stock.symbol}>
                <button type="button" disabled={isTaken} onClick={() => onPick(stock)}>
                  <span>
                    {stock.name}
                    <small>
                      {tickerOf(stock.symbol)}, {stock.exchange}
                      {isTaken && ' (on your list already)'}
                    </small>
                  </span>
                  <strong>{formatPrice(stock.price)}</strong>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </form>
  );
}

/** Adds, changes or deletes a stock. */
export default function StockForm({ stock, price, taken, save, onAdded, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState<Found>();
  const [low, setLow] = useState(stock?.low?.toString() ?? '');
  const [high, setHigh] = useState(stock?.high.toString() ?? '');
  const [note, setNote] = useState(stock?.note ?? '');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const close = () => dialog.current?.close();
  const subject = stock ?? picked;
  const now = stock ? price : picked?.price;
  const range = { low: low ? Number(low) : null, high: Number(high) };
  const mistake =
    range.low !== null && range.high > 0 && range.low > range.high
      ? 'The lowest price has to be below the highest.'
      : undefined;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const change = { ...range, note: note.trim() };
    if (stock) {
      save(changeStock(stock.id, change));
    } else {
      const { symbol, name, exchange } = picked!;
      save(addStock({ symbol, name, exchange, ...change }).then(onAdded));
    }
    close();
  };

  return (
    <dialog
      ref={dialog}
      className="rt-dialog st-dialog"
      aria-labelledby="st-form-title"
      onClose={onClose}
    >
      <div className="ct-modal-header">
        <h3 id="st-form-title">{subject?.name ?? 'Add a stock'}</h3>
        <button type="button" className="ct-modal-close" onClick={close} aria-label="Close">
          ✕
        </button>
      </div>
      {!subject && <Search taken={taken} onPick={setPicked} />}
      {subject && deleting && (
        <div className="ct-form">
          <p className="rt-note">Delete {subject.name} with its range and note?</p>
          <div className="ct-modal-actions">
            <button type="button" className="ct-btn-ghost" onClick={() => setDeleting(false)}>
              Keep it
            </button>
            <button
              type="button"
              className="ct-btn-danger"
              onClick={() => {
                save(deleteStock(stock!.id));
                close();
              }}
            >
              Delete it
            </button>
          </div>
        </div>
      )}
      {subject && !deleting && (
        <form className="ct-form" onSubmit={onSubmit}>
          <p className="rt-note">
            {tickerOf(subject.symbol)}, {subject.exchange}
            {now !== undefined && `. Price now: ${formatPrice(now)}`}
          </p>
          <div className="rt-times">
            <div className="ct-field">
              <label htmlFor="st-low">Buy from, ₹ (optional)</label>
              <input
                id="st-low"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                value={low}
                onChange={(event) => setLow(event.target.value)}
              />
            </div>
            <div className="ct-field">
              <label htmlFor="st-high">Up to, ₹</label>
              <input
                id="st-high"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                value={high}
                onChange={(event) => setHigh(event.target.value)}
                autoFocus={!stock}
                required
              />
            </div>
          </div>
          {mistake ? (
            <p className="rt-message is-failed" role="alert">
              {mistake}
            </p>
          ) : (
            now !== undefined &&
            range.high > 0 && <p className="rt-note">{HINTS[zoneOf(now, range)]}</p>
          )}
          <div className="ct-field">
            <label htmlFor="st-note">Note (optional)</label>
            <textarea
              id="st-note"
              rows={2}
              maxLength={300}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Why you want it. It is part of the email."
            />
          </div>
          <div className="ct-modal-actions">
            <div className="rt-more">
              {stock ? (
                <button type="button" className="ct-btn-danger" onClick={() => setDeleting(true)}>
                  Delete
                </button>
              ) : (
                <button type="button" className="ct-btn-ghost" onClick={() => setPicked(undefined)}>
                  Back
                </button>
              )}
            </div>
            <button type="submit" className="ct-btn-primary" disabled={Boolean(mistake)}>
              {stock ? 'Save' : 'Add stock'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
