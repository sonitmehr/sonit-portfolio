import { useState } from 'react';
import { plural } from '../../../utils';
import { shortDate, wholeMoney } from '../../ExpenseTracker/format';
import { SelectField } from '../fields';
import Icon from '../Icon';
import Loading from '../Loading';
import Thumb from '../Thumb';
import { useCollection } from '../useCollection';
import { useNotice } from '../useNotice';
import CardForm from './CardForm';
import { deleteCard, NETWORKS, saveCard, setPublic, STATUSES, TYPES, type Card } from './cards';
import './CreditCardTracker.css';

const count = new Intl.NumberFormat('en-IN');
const sum = (cards: Card[], field: 'rewardPoints' | 'cashbackEarned') =>
  cards.reduce((total, card) => total + (Number(card[field]) || 0), 0);

type Options = readonly (readonly [value: string, text: string])[];
const nameOf = (options: Options, value?: string) =>
  options.find(([option]) => option === value)?.[1] ?? value;

const join = (parts: unknown[]) => parts.filter(Boolean).join(', ');

/** Shows only the credit or debit cards, or those with one status. */
const FILTERS = [
  { value: 'credit', label: 'Credit', fits: (card: Card) => card.cardType !== 'debit' },
  { value: 'debit', label: 'Debit', fits: (card: Card) => card.cardType === 'debit' },
  ...STATUSES.map(([value, label]) => ({
    value,
    label,
    fits: (card: Card) => card.status === value,
  })),
];

interface EntryProps {
  card: Card;
  onEdit: () => void;
  onPublish: () => void;
}

function Entry({ card, onEdit, onPublish }: EntryProps) {
  const { cardName, rewardPoints = 0, cashbackEarned = 0, creditLimit, benefits, notes } = card;
  const facts = [
    ['Since', card.joiningDate && shortDate(card.joiningDate)],
    ['Limit', creditLimit && wholeMoney.format(creditLimit)],
    ['Benefits', benefits?.join(', ')],
    ['Notes', notes],
  ].filter(([, value]) => value);

  return (
    <article className="md-card">
      <div className="md-media">
        <Thumb src={card.cardImageUrl} icon="card" className="cc-picture" />
        <div>
          <h2>{cardName}</h2>
          <p className="md-note">
            {join([card.issuer, nameOf(NETWORKS, card.network), nameOf(TYPES, card.cardType)])}
          </p>
          <p className="md-note">
            {join([nameOf(STATUSES, card.status ?? 'active'), card.isPublic && 'public'])}
          </p>
        </div>
        <button
          type="button"
          className="md-icon-btn"
          onClick={onEdit}
          aria-haspopup="dialog"
          aria-label={`Edit ${cardName}`}
        >
          <Icon name="edit" />
        </button>
      </div>
      <p>
        {join([
          `${wholeMoney.format(card.annualFee ?? 0)} a year`,
          rewardPoints > 0 && `${count.format(rewardPoints)} points`,
          cashbackEarned > 0 && `${wholeMoney.format(cashbackEarned)} cashback`,
        ])}
      </p>
      {facts.length > 0 && (
        <details className="md-more">
          <summary>
            Details<span className="md-sr"> of {cardName}</span>
          </summary>
          <dl className="md-facts">
            {facts.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      <div className="md-actions">
        <button type="button" className="md-btn" onClick={onPublish}>
          {card.isPublic ? 'Make private' : 'Make public'}
          <span className="md-sr">: {cardName}</span>
        </button>
      </div>
    </article>
  );
}

/** Admin > Cards. */
export default function CreditCardTracker() {
  const { items, failed } = useCollection<Card>('creditCards');
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState<Card | 'new'>();
  const { notice, save } = useNotice();

  if (!items) return <Loading failed={failed} />;
  const cards = [...items].sort(
    (a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0),
  );
  const { fits } = FILTERS.find(({ value }) => value === filter) ?? {};
  const shown = fits ? cards.filter(fits) : cards;
  const edited = editing === 'new' ? undefined : editing;

  return (
    <div className="md md-stack">
      <dl className="md-card md-numbers">
        {[
          ['Cards', cards.length],
          ['Active', cards.filter((card) => card.status === 'active').length],
          ['Reward points', count.format(sum(cards, 'rewardPoints'))],
          ['Cashback', wholeMoney.format(sum(cards, 'cashbackEarned'))],
        ].map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="md-filters">
        <SelectField
          label="Show"
          value={filter}
          onChange={setFilter}
          options={[
            ['all', `All cards (${cards.length})`],
            ...FILTERS.map(
              ({ value, label, fits }) =>
                [value, `${label} (${cards.filter(fits).length})`] as const,
            ),
          ]}
        />
      </div>
      <div className="md-head">
        <p className="md-note">{plural(shown.length, 'card')}</p>
        <button type="button" className="md-btn" onClick={() => setEditing('new')}>
          <Icon name="add" />
          Add card
        </button>
      </div>
      {shown.length > 0 ? (
        <div className="md-grid">
          {shown.map((card) => (
            <Entry
              key={card.id}
              card={card}
              onEdit={() => setEditing(card)}
              onPublish={() =>
                save(
                  setPublic(card.id, !card.isPublic),
                  card.isPublic ? 'The card is private now.' : 'The card is public now.',
                )
              }
            />
          ))}
        </div>
      ) : (
        <p className="md-card">{cards.length ? 'No card fits this filter.' : 'No cards yet.'}</p>
      )}
      {editing && (
        <CardForm
          card={edited}
          onSave={(details) =>
            save(saveCard(edited?.id, details), edited ? 'Card saved.' : 'Card added.')
          }
          onDelete={() => save(deleteCard(edited!.id), 'Card deleted.')}
          onClose={() => setEditing(undefined)}
        />
      )}
      {notice}
    </div>
  );
}
