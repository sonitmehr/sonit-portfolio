import {
  formatPrice,
  formatRange,
  growwLink,
  tickerOf,
  zoneOf,
} from '../../../../functions/stocks/rules.mjs';
import { dayOf, timeOf } from '../../../../functions/shared.mjs';
import { formatDate, formatTime } from '../Growth/format';
import type { Price, Stock } from './useStocks';

const percent = new Intl.NumberFormat('en-IN', { style: 'percent', maximumFractionDigits: 1 });
const change = new Intl.NumberFormat('en-IN', {
  style: 'percent',
  minimumFractionDigits: 2,
  signDisplay: 'exceptZero',
});

/** "In your range" or "₹30 (2.5%) above your range". */
function describe(price: number, stock: Stock) {
  const zone = zoneOf(price, stock);
  if (zone === 'inside') return { zone, text: 'In your range' };
  const edge = zone === 'above' ? stock.high : (stock.low as number);
  const gap = Math.abs(price - edge);
  // Two decimals, because 1200.1 - 1200 is 0.0999….
  const amount = formatPrice(Math.round(gap * 100) / 100);
  return { zone, text: `${amount} (${percent.format(gap / edge)}) ${zone} your range` };
}

interface Props {
  stock: Stock;
  price?: Price;
  /** The day in India, such as "2026-12-28". */
  today: string;
  onEdit: () => void;
}

export default function StockCard({ stock, price: latest, today, onEdit }: Props) {
  const ticker = tickerOf(stock.symbol);
  const { price, previousClose, at, missing } = latest ?? {};
  const state = price === undefined ? undefined : describe(price, stock);
  const day = price !== undefined && previousClose ? price / previousClose - 1 : undefined;

  return (
    <li className={`rt-card st-card ${state ? `is-${state.zone}` : ''}`}>
      <div className="rt-routine-head">
        <div>
          <h4>{stock.name}</h4>
          <p className="rt-note">
            {ticker}, {stock.exchange}
          </p>
        </div>
        {price !== undefined && (
          <div className="st-price">
            <strong>{formatPrice(price)}</strong>
            {day !== undefined && (
              <span className={day < 0 ? 'is-down' : day > 0 ? 'is-up' : undefined}>
                {change.format(day)}
              </span>
            )}
          </div>
        )}
      </div>
      <div>
        <p className="st-state">{state?.text ?? 'No price yet'}</p>
        <p className="rt-note">You buy at {formatRange(stock)}</p>
      </div>
      {stock.note && <p className="st-note">{stock.note}</p>}
      {missing ? (
        <p className="rt-message is-failed">
          Yahoo sent no price at the last check.
          {at && ` This one is from ${formatDate(dayOf(at))}, ${formatTime(timeOf(at))}.`}
        </p>
      ) : (
        at &&
        dayOf(at) !== today && <p className="rt-note">Last traded on {formatDate(dayOf(at))}.</p>
      )}
      <div className="rt-actions">
        <a
          className="ct-btn-ghost st-link"
          href={growwLink(stock.symbol)}
          target="_blank"
          rel="noreferrer"
        >
          Open in Groww ↗
        </a>
        <button
          type="button"
          className="ct-btn-ghost"
          onClick={onEdit}
          aria-label={`Edit ${stock.name}`}
        >
          Edit
        </button>
      </div>
    </li>
  );
}
