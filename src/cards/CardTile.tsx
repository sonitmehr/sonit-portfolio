import { useState } from 'react';
import type { Card } from './cards';

/** A picture already shows the bank and the network. Without one, the card is drawn. */
function Front({ card }: { card: Card }) {
  const [failed, setFailed] = useState(false);
  if (card.picture && !failed) {
    return (
      <img
        className="rpg-cc-face"
        src={card.picture}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <div className="rpg-cc-face rpg-cc-drawn" aria-hidden="true">
      <p>
        <span>{card.issuer}</span>
        <span>{card.network}</span>
      </p>
      <i />
      <p>•••• •••• •••• ••••</p>
      <p className="rpg-goal-title">{card.name}</p>
    </div>
  );
}

interface Props {
  card: Card;
  turned: boolean;
  onTurn: () => void;
}

/** A card in its slot. It turns over to show the details on its back. */
export default function CardTile({ card, turned, onTurn }: Props) {
  return (
    <li className={`rpg-cc ${turned ? 'is-turned' : ''}`}>
      <div className="rpg-cc-text">
        <p className="rpg-cc-meta">
          <span>{[card.issuer, card.network].filter(Boolean).join(' · ')}</span>
          <span>{card.status}</span>
        </p>
        <h3 className="rpg-goal-title">{card.name}</h3>
        <button type="button" className="rpg-cc-open" aria-expanded={turned} onClick={onTurn}>
          {turned ? 'Hide details' : 'See details'}
          <span className="sr-only"> of {card.name}</span>
        </button>
      </div>
      <div className="rpg-cc-slot">
        <div className="rpg-cc-turn">
          <Front key={card.picture} card={card} />
          <div className="rpg-cc-face rpg-cc-back" aria-hidden={!turned}>
            <dl>
              {card.facts.map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {card.benefits.length > 0 && (
              <ul aria-label="Key benefits">
                {card.benefits.map((benefit, i) => (
                  <li key={i}>{benefit}</li>
                ))}
              </ul>
            )}
            {card.notes && <p>{card.notes}</p>}
          </div>
        </div>
      </div>
    </li>
  );
}
