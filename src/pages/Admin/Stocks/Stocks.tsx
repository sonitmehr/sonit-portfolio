import { useState } from 'react';
import { dayOf, timeOf } from '../../../../functions/shared.mjs';
import { CHECK_MINUTES, zoneOf } from '../../../../functions/stocks/rules.mjs';
import { formatDate, formatTime } from '../Growth/format';
import { useClock } from '../Growth/useGrowth';
import { useTask } from '../Growth/useTask';
import EmailCard from './EmailCard';
import StockCard from './StockCard';
import StockForm from './StockForm';
import { refreshPrices, useStocks, type Price, type Stock } from './useStocks';
import '../Growth/GrowthTracker.css';
import '../Growth/Routines.css';
import './Stocks.css';

/** Stocks in their range first, then the ones closest to it. */
function sortByDistance(stocks: Stock[], prices: Record<string, Price>) {
  const distance = (stock: Stock) => {
    const price = prices[stock.id]?.price;
    if (price === undefined) return Infinity;
    const zone = zoneOf(price, stock);
    if (zone === 'inside') return 0;
    const edge = zone === 'above' ? stock.high : (stock.low as number);
    return Math.abs(price / edge - 1);
  };
  return stocks
    .map((stock) => ({ stock, distance: distance(stock) }))
    .sort((a, b) =>
      a.distance === b.distance
        ? a.stock.name.localeCompare(b.stock.name)
        : a.distance - b.distance,
    )
    .map(({ stock }) => stock);
}

/** Admin > Stocks: the stocks to buy at a certain price, and where they stand now. */
export default function Stocks() {
  const today = dayOf(useClock());
  const { stocks, watch, email, problem, save } = useStocks();
  const [editing, setEditing] = useState<Stock | 'new'>();
  const { busy, run, message } = useTask();

  if (!stocks || !email) {
    return <div className="ct-loading">{problem ?? 'Loading your stocks...'}</div>;
  }

  const { checkedAt, error, prices = {} } = watch;
  const refresh = () =>
    run(async () => {
      await refreshPrices();
      return '';
    });

  return (
    <div className="rt">
      {problem && (
        <p className="rt-message is-failed" role="alert">
          {problem}
        </p>
      )}
      {stocks.length ? (
        <section className="st-list" aria-labelledby="st-title">
          <div className="rt-section-head">
            <h3 id="st-title">Stocks you want to buy</h3>
            <button type="button" className="ct-add-btn" onClick={() => setEditing('new')}>
              + Add stock
            </button>
          </div>
          <div className="st-checked">
            <p className="rt-note">
              Checked every {CHECK_MINUTES} minutes while the market is open.{' '}
              {checkedAt
                ? `Last time: ${formatDate(dayOf(checkedAt))}, ${formatTime(timeOf(checkedAt))}.`
                : 'Not checked yet.'}
            </p>
            <button type="button" className="ct-btn-ghost" disabled={busy} onClick={refresh}>
              {busy ? 'One moment…' : 'Refresh'}
            </button>
          </div>
          {error && !busy && <p className="rt-message is-failed st-error">{error}</p>}
          {!error && message}
          <ul className="rt-routines">
            {sortByDistance(stocks, prices).map((stock) => (
              <StockCard
                key={stock.id}
                stock={stock}
                price={prices[stock.id]}
                today={today}
                onEdit={() => setEditing(stock)}
              />
            ))}
          </ul>
        </section>
      ) : (
        <div className="ct-empty">
          <div className="ct-empty-icon">📈</div>
          <p>
            Add a stock and the price you want to pay for it. You get an email when it comes into
            that range, and buy it yourself.
          </p>
          <button type="button" className="ct-btn-primary" onClick={() => setEditing('new')}>
            Add your first stock
          </button>
        </div>
      )}
      <EmailCard email={email} />
      {editing && (
        <StockForm
          stock={editing === 'new' ? undefined : editing}
          price={editing === 'new' ? undefined : prices[editing.id]?.price}
          taken={stocks.map(({ symbol }) => symbol)}
          save={save}
          onAdded={refresh}
          onClose={() => setEditing(undefined)}
        />
      )}
    </div>
  );
}
